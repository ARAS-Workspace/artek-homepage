// SPDX-License-Identifier: AGPL-3.0-or-later
// noinspection JSUnusedGlobalSymbols

/*
 * Copyright (C) 2026 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of artek.tc.
 *
 * artek.tc is free software: you can redistribute it and/or modify it
 * under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at your
 * option) any later version. See <https://www.gnu.org/licenses/>.
 */

/**
 * artek.tc AI Worker — Claude-backed AI assistant (ai.artek.tc)
 *
 * Endpoints: POST /api/v1/session (Turnstile → session token), POST
 * /api/v1/conversation (session → conversation key) and POST /api/v1/chat.
 *
 * Scheduled: once a day (CONFIG.records.retentionCron) the turns older than
 * ninety days are deleted from the record (records/retention.ts), unless the
 * deletion is turned off (CONFIG.records.isEnabled).
 *
 * Chat pipeline (order is load-bearing):
 *   CORS/preflight → path/method → session HMAC verify (401) → the session's
 *   own counter (429) → declared-length fast path + size-bounded body read
 *   (409 when the conversation is full) →
 *   validation, the conversation key's presence included (400) → conversation
 *   key signature (409) → integrity verify, the chain started from the key
 *   (409) → gateway configuration (503 when it is missing) → llms-full fetch
 *   (503 when the site context cannot be read) → Claude stream → SSE out → D1
 *   insert AWAITED before `done`. An answer the model did not finish ends in
 *   `incomplete` instead and is not inserted.
 *
 * The session check comes before the size checks on purpose: a caller with no
 * session is told that, rather than being told the conversation it never
 * started is full — and its body is never read either way.
 *
 * Nothing here meters spend. The model is reached only through AI Gateway,
 * which holds the budget, the rate limit for the whole site and the key that
 * pays for the call, so the ceiling is enforced where the cost is actually
 * known. When the gateway refuses, its answer arrives mid-stream — after the
 * SSE response has already been opened — so it is reported as an `error`
 * event rather than as a status: `AGENT_UNAVAILABLE`, which ends the
 * conversation, when the budget is used up or the credential is refused, and
 * `RATE_LIMITED`, which asks for another try, for every other 429.
 *
 * What the worker counts itself is requests. Each session token may send
 * eight chat requests in sixty seconds (SESSION_RATE_LIMITER in
 * wrangler.jsonc, see session/rate.ts); one more is answered 429
 * `RATE_LIMITED` before anything of it is read.
 */

import { describeFailure, describeRefusal, gatewaySentences, streamChatCompletion } from './claude/manager';
import type { Upstream } from './claude/manager';
import { CONFIG } from './config';
import { corsHeaders, preflightResponse } from './cors';
import {
	hashBlock,
	hashContext as hashContextOf,
	logConversationBlock,
	verifyHistory,
} from './integrity/chain';
import { getLlmsContext } from './llms/context';
import { deleteExpiredTurns, expiryCutoff } from './records/retention';
import { issueConversationKey, verifyConversationKey } from './session/conversation';
import { withinSessionRate } from './session/rate';
import { issueSessionToken, verifySessionToken } from './session/token';
import { validateChatRequest } from './validation/request';
import { verifyTurnstileToken } from './session/turnstile';
import { getTranslations, parseLocale } from './translations';
import type { Locale } from './translations';
import { readJsonBody } from './utils/body';
import { errorResponse } from './utils/errors';
import { logError, logInfo, logWarn } from './utils/logging';
import { sseEvent, sseHeaders } from './utils/sse';
import { readOrigin } from './visitor/origin';
import type { ConversationBlock, ConversationResponse, Env, ErrorType, SessionResponse } from './types';

export default {
	async fetch(request, env): Promise<Response> {
		try {
			if (request.method === 'OPTIONS') {
				return preflightResponse(request, env);
			}

			const t = getTranslations(addressLocale(request));
			const { pathname } = new URL(request.url);
			const isSession = pathname === CONFIG.endpoints.session;
			const isChat = pathname === CONFIG.endpoints.chat;
			const isConversation = pathname === CONFIG.endpoints.conversation;

			if (!isSession && !isChat && !isConversation) {
				return errorResponse(request, env, 'NOT_FOUND', t.errors.endpointNotFound, 404);
			}
			if (request.method !== 'POST') {
				return errorResponse(request, env, 'METHOD_NOT_ALLOWED', t.errors.methodNotAllowed, 405);
			}

			// Awaited, not just returned: `return promise` leaves the try block
			// before the promise settles, so every rejection from the handlers
			// would bypass the catch below — and with it the localized envelope,
			// the CORS headers that envelope carries, and the error log.
			if (isSession) {
				return await handleSession(request, env);
			}
			if (isConversation) {
				return await handleConversation(request, env);
			}
			return await handleChat(request, env);
		} catch (error) {
			logError('unhandled_error', error);
			const t = getTranslations(addressLocale(request));
			return errorResponse(request, env, 'API_ERROR', t.errors.apiError, 500);
		}
	},

	/**
	 * The daily run: the turns older than the record keeps them are deleted
	 * (records/retention.ts). It runs on the one cron wrangler.jsonc gives,
	 * CONFIG.records.retentionCron, and is timed by when it was scheduled. A
	 * run under another cron deletes nothing and logs the cron. A deletion
	 * that fails is logged and thrown, and the next day's run deletes what
	 * this one left. With the deletion turned off (CONFIG.records.isEnabled),
	 * a run deletes nothing and logs that it is off.
	 */
	async scheduled(controller, env): Promise<void> {
		if (!CONFIG.records.isEnabled) {
			logInfo('records_retention_disabled');
			return;
		}
		if (controller.cron !== CONFIG.records.retentionCron) {
			logWarn('scheduled_unknown_cron', { cron: controller.cron });
			return;
		}
		try {
			const deleted = await deleteExpiredTurns(env, controller.scheduledTime);
			logInfo('records_expired', { deleted, before: new Date(expiryCutoff(controller.scheduledTime)).toISOString() });
		} catch (error) {
			logError('records_expiry_failed', error);
			throw error;
		}
	},
} satisfies ExportedHandler<Env>;

/**
 * The language the address asks for (`?locale=`), the default when it names
 * none. It is the language of everything said before the body is read, and of
 * a fault that leaves no body to read it from.
 */
function addressLocale(request: Request): Locale {
	return parseLocale(new URL(request.url).searchParams.get('locale'));
}

/** Client IP for Turnstile's remoteip. The record reads its own (visitor/origin.ts). */
function getClientIp(request: Request): string {
	return request.headers.get('CF-Connecting-IP') ?? 'unknown';
}

/**
 * Whether the client declared a body larger than the cap.
 *
 * A fast path only. `Content-Length` is a client-supplied hint and is simply
 * absent on a chunked upload, so nothing is trusted to it — the cap that
 * actually holds is applied while the body is read, in `readJsonBody`. What
 * this buys is refusing an oversized request without reading it.
 *
 * It runs inside each handler rather than in front of both, so that a refusal
 * the caller has not earned the right to hear comes second: an unauthenticated
 * request to the chat endpoint is answered 401 without its body being read at
 * all, instead of being told the conversation it never started is full.
 */
function declaresOversizedBody(request: Request): boolean {
	const declared = Number.parseInt(request.headers.get('Content-Length') ?? '', 10);
	return Number.isFinite(declared) && declared > CONFIG.validation.maxRequestBodySize;
}

/**
 * The gateway configuration, or null when it is incomplete.
 *
 * Null is a refusal rather than a fallback. Every ceiling this agent has —
 * the spend limit, the rate limit, the key that pays — lives in the gateway, so
 * a worker that quietly called Anthropic directly would be a worker that had
 * lost all of them at once, and it would look like it was working.
 */
function readUpstream(env: Env): Upstream | null {
	const baseURL = env.ANTHROPIC_BASE_URL ?? '';
	const token = env.CF_AIG_TOKEN ?? '';
	if (baseURL === '' || token === '') {
		return null;
	}
	// An empty alias is treated as unset, like the two fields above: a var that
	// is present but blank is a configuration mistake, and forwarding it would
	// ask the gateway for a stored key named "".
	const alias = env.CF_AIG_KEY_ALIAS ?? '';
	return { baseURL, token, keyAlias: alias === '' ? 'default' : alias };
}

/** Why a call to the model was refused, by the name the log gives it. */
type RefusalReason = 'credential' | 'gateway_budget' | 'provider_budget' | 'billing' | 'rate';

/**
 * How a thrown upstream error is reported when it is a refusal rather than a
 * fault: `AGENT_UNAVAILABLE`, which ends the conversation, or `RATE_LIMITED`,
 * which asks for another try. Null for anything else.
 *
 * 429 is a limit, and it is given for reasons a visitor has to be told apart. A
 * budget that is used up stays used up until its period turns over, so the
 * conversation ends. A rate that is too high passes in a moment, so the visitor
 * is asked to try again. The gateway names its budget, a policy of its own, in
 * what it says ("Spending limit exceeded"; no code is documented for it). The provider names
 * the monthly cap of the account by a code. Any other 429 is a rate, the
 * gateway's own (code 2003, "Rate limited") or the provider's. None of them
 * carries a retry time, and none is promised.
 *
 * Money ends the conversation in three more ways, all the provider's: a 402, a
 * 400 whose sentence says that a limit set in its console was reached, and a 400
 * whose sentence says that the prepaid credit is used up. The first two are read
 * from its documentation. The last is not in it, and is known from what its
 * users report. None of them has been seen.
 *
 * 401 and 403 are the credential: a wrong or revoked CF_AIG_TOKEN, a stored
 * provider key the gateway will not use, or a policy of the gateway that does
 * not allow the request. They are operator errors and belong
 * with the missing-configuration refusal rather than with transient faults — a
 * visitor retrying a misconfigured deployment only meets the same wall, and the
 * composer should close instead of inviting that. A stored key the gateway
 * cannot find is one of them and comes as a 400: code 2040 for a name no key is
 * stored under, which it was seen to send, and 2044, from its documentation, for
 * no key at all. The gateway's other 400s are not: a provider that did not answer
 * it (code 2005) is one, and passes.
 */
function upstreamRefusal(error: unknown): { type: ErrorType; reason: RefusalReason } | null {
	if (typeof error !== 'object' || error === null) {
		return null;
	}
	const { status, error: body } = error as { status?: unknown; error?: unknown };
	if (status === 401 || status === 403 || (status === 400 && storedKeyMissing(body))) {
		return { type: 'AGENT_UNAVAILABLE', reason: 'credential' };
	}
	if (status === 402 || (status === 400 && providerSays(body).sentence.startsWith(PROVIDER_CREDIT))) {
		return { type: 'AGENT_UNAVAILABLE', reason: 'billing' };
	}
	if (status === 429 && spendingCapReached(body)) {
		return { type: 'AGENT_UNAVAILABLE', reason: 'gateway_budget' };
	}
	if ((status === 429 || status === 400) && providerCapReached(body)) {
		return { type: 'AGENT_UNAVAILABLE', reason: 'provider_budget' };
	}
	return status === 429 ? { type: 'RATE_LIMITED', reason: 'rate' } : null;
}

/** The refusals nobody but the operator can end. The log tells them as errors, the others as warnings. */
const OPERATORS: readonly RefusalReason[] = ['credential', 'provider_budget', 'billing'];

/** The provider's code for the monthly cap of the account's usage tier. */
const PROVIDER_CAP_CODE = 'enforced_spend_limit_reached';

/** How the provider begins its sentence for a limit an organization or a workspace set itself. */
const PROVIDER_CAP = 'you have reached your specified';

/** How the provider begins its sentence for a prepaid credit that is used up. */
const PROVIDER_CREDIT = 'your credit balance is too low';

/** The gateway's codes for a stored provider key it cannot find, and how it begins the sentence of the second. */
const KEY_MISSING_CODES: readonly unknown[] = [2040, 2044];
const KEY_MISSING = 'customer-provided provider credentials are required';

/** The gateway's sentence for a used-up budget, compared without regard to case. */
const SPENDING_CAP = 'spending limit exceeded';

/** Whether an error body is the gateway saying that its budget is used up. */
const spendingCapReached = (body: unknown): boolean =>
	gatewaySentences(body).some((said) => said.toLowerCase().includes(SPENDING_CAP));

/** Whether an error body is the gateway saying that it holds no key of the provider, by its code or its sentence. */
const storedKeyMissing = (body: unknown): boolean =>
	KEY_MISSING_CODES.includes((body as { internalCode?: unknown } | null | undefined)?.internalCode) ||
	gatewaySentences(body).some((said) => said.toLowerCase().startsWith(KEY_MISSING));

/**
 * What an error body of the provider's says: its sentence, in small letters, and
 * its code. Of the sentence only the beginning may be compared, for a refusal
 * can go on with what a visitor wrote.
 */
function providerSays(body: unknown): { sentence: string; code: unknown } {
	const { message, details } = ((body as { error?: unknown } | null | undefined)?.error ?? {}) as {
		message?: unknown;
		details?: { error_code?: unknown } | null;
	};
	return { sentence: typeof message === 'string' ? message.toLowerCase() : '', code: details?.error_code };
}

/** Whether an error body is the provider saying that its budget is used up, by its code or its sentence. */
function providerCapReached(body: unknown): boolean {
	const { sentence, code } = providerSays(body);
	return code === PROVIDER_CAP_CODE || sentence.startsWith(PROVIDER_CAP);
}

/**
 * POST /api/v1/session — Turnstile siteverify → signed session token.
 * Order: parse → token presence → siteverify → issue. Nothing throttles
 * siteverify; Turnstile itself is the gate. `locale` in the body is
 * optional and only localizes errors; the refusals before the body is read
 * take it from the address.
 */
async function handleSession(request: Request, env: Env): Promise<Response> {
	const unread = getTranslations(addressLocale(request));
	if (declaresOversizedBody(request)) {
		return errorResponse(request, env, 'PAYLOAD_TOO_LARGE', unread.errors.payloadTooLarge, 413);
	}

	const read = await readJsonBody(request, CONFIG.validation.maxRequestBodySize);
	if (!read.ok) {
		return read.reason === 'too-large'
			? errorResponse(request, env, 'PAYLOAD_TOO_LARGE', unread.errors.payloadTooLarge, 413)
			: errorResponse(request, env, 'VALIDATION_ERROR', unread.errors.invalidJson, 400);
	}

	const body = (read.value ?? {}) as Record<string, unknown>;
	const locale = parseLocale(body.locale);
	const t = getTranslations(locale);

	const turnstileToken = body.turnstileToken;
	if (typeof turnstileToken !== 'string' || turnstileToken.length === 0) {
		return errorResponse(request, env, 'VALIDATION_ERROR', t.errors.turnstileTokenMissing, 400);
	}

	const verdict = await verifyTurnstileToken(env, turnstileToken, getClientIp(request));
	if (!verdict.ok) {
		logWarn('session_turnstile_rejected', { errorCodes: verdict.errorCodes });
		return errorResponse(request, env, 'TURNSTILE_FAILED', t.errors.turnstileFailed, 403);
	}

	const { token, payload } = await issueSessionToken(env.SESSION_SIGNING_KEY);
	logInfo('session_issued', { exp: payload.exp });

	const responseBody: SessionResponse = { token, expiresAt: payload.exp * 1000 };
	return new Response(JSON.stringify(responseBody, null, 2), {
		status: 200,
		headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(request, env) },
	});
}

/**
 * POST /api/v1/conversation — session-gated → signed conversation key.
 * A conversation's integrity chain starts from its key: the client asks for
 * one before the first message of a conversation and keeps it beside that
 * conversation. Nothing is read from the body and nothing is stored here — the
 * signature is what later shows that this worker issued the key. The locale
 * comes from the query string and only localizes the refusal.
 */
async function handleConversation(request: Request, env: Env): Promise<Response> {
	const t = getTranslations(addressLocale(request));

	const given = request.headers.get('Authorization') ?? '';
	const holder = given.startsWith('Bearer ') ? await verifySessionToken(given.slice(7), env.SESSION_SIGNING_KEY) : null;
	if (holder === null) {
		return errorResponse(request, env, 'SESSION_INVALID', t.errors.sessionInvalid, 401);
	}

	const { key } = await issueConversationKey(env.CONVERSATION_SIGNING_KEY);
	logInfo('conversation_issued');

	const responseBody: ConversationResponse = { key };
	return new Response(JSON.stringify(responseBody, null, 2), {
		status: 200,
		headers: { ...corsHeaders(request, env), 'Content-Type': 'application/json; charset=utf-8' },
	});
}

/**
 * POST /api/v1/chat — session-gated, integrity-chained, SSE-streamed chat.
 * Pre-parse gates speak the language of the address (the body is unread yet).
 */
async function handleChat(request: Request, env: Env): Promise<Response> {
	// The locale twice over, and both are needed. The body carries it, but the
	// refusals below happen before the body is read — a conversation that has
	// run its length is turned away without being parsed — so a copy rides on
	// the query string where it can be read first. Without it every visitor who
	// simply reached the end of a conversation, which is a routine event rather
	// than an error, would be told so in the default language.
	const t = getTranslations(addressLocale(request));

	// 1. Session (cheap HMAC — before anything stateful; 401 → client re-solves Turnstile)
	const authorization = request.headers.get('Authorization') ?? '';
	const bearer = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
	const session = bearer === '' ? null : await verifySessionToken(bearer, env.SESSION_SIGNING_KEY);
	if (session === null) {
		return errorResponse(request, env, 'SESSION_INVALID', t.errors.sessionInvalid, 401);
	}

	// The session's own counter, before anything of the request is read: eight
	// chat requests in sixty seconds for each token (the binding's limit, in
	// wrangler.jsonc). One more is told to wait, and neither its body, nor the
	// record, nor the model is touched. Every request with a valid session is
	// counted, the ones refused further down included.
	if (!(await withinSessionRate(env.SESSION_RATE_LIMITER, bearer))) {
		logWarn('session_rate_limited');
		return errorResponse(request, env, 'RATE_LIMITED', t.errors.tooManyMessages, 429);
	}

	// 2. Body + validation. An oversized body here is the conversation reaching
	// its length — a hard stop, on purpose: this conversation is over and the
	// visitor starts a new one. Rolling silently into a fresh chain would hide
	// that the agent no longer remembers what came before. The declared length
	// is checked first so an over-cap conversation is refused without being
	// read; a client that declares nothing is caught by the reader instead.
	if (declaresOversizedBody(request)) {
		return errorResponse(request, env, 'CONVERSATION_FULL', t.errors.conversationFull, 409);
	}

	const read = await readJsonBody(request, CONFIG.validation.maxRequestBodySize);
	if (!read.ok) {
		return read.reason === 'too-large'
			? errorResponse(request, env, 'CONVERSATION_FULL', t.errors.conversationFull, 409)
			: errorResponse(request, env, 'VALIDATION_ERROR', t.errors.invalidJson, 400);
	}

	const validation = validateChatRequest(read.value);
	const tl = getTranslations(validation.locale);
	if (!validation.valid) {
		return errorResponse(request, env, 'VALIDATION_ERROR', tl.errors.validationFailed, 400, {
			details: validation.details,
		});
	}

	// 3. The conversation key — issued by this worker, or the history it opens
	// is not one the worker can vouch for. A key it did not issue is answered
	// as a forged history is: the conversation ends and a new one is started.
	const conversation = await verifyConversationKey(validation.request.conversation, env.CONVERSATION_SIGNING_KEY);
	if (conversation === null) {
		logWarn('conversation_key_invalid');
		return errorResponse(request, env, 'INTEGRITY_VIOLATION', tl.errors.conversationKeyInvalid, 409);
	}

	// 4. Integrity — the client-sent history must anchor in D1, under its key
	const integrity = await verifyHistory(env, validation.request.messages, conversation.cid);
	if (integrity.kind === 'violation') {
		logWarn('integrity_violation');
		return errorResponse(request, env, 'INTEGRITY_VIOLATION', tl.errors.integrityViolation, 409);
	}

	// 5. Upstream configuration. The gateway holds the spend limit, the rate
	// limit and the provider key, so a worker that cannot reach it has no
	// ceiling to fall back on — better to refuse the turn than to answer it
	// unbounded. Misconfiguration is an operator error, so it reads as the
	// agent being unavailable rather than as anything the visitor did.
	//
	// This is a free environment read and could sit ahead of the body read and
	// the integrity SELECT, which would spare a broken deployment that work. It
	// stays here because the refusal is shown to a visitor and the locale it is
	// written in comes from the body: moving it earlier would answer every
	// English visitor in Turkish. A deployment missing its gateway configuration
	// is already broken and rare; the wasted SELECT is cheaper than the wrong
	// language.
	const upstream = readUpstream(env);
	if (upstream === null) {
		logError('gateway_not_configured', new Error('ANTHROPIC_BASE_URL or CF_AIG_TOKEN is missing'));
		return errorResponse(request, env, 'AGENT_UNAVAILABLE', tl.errors.agentUnavailable, 503);
	}

	// 6. Fresh site context (fetched per message, outside the chain)
	let llmsContext: string;
	try {
		llmsContext = await getLlmsContext(env, validation.locale);
	} catch (error) {
		logError('llms_context_unavailable', error, { locale: validation.locale });
		return errorResponse(request, env, 'API_ERROR', tl.errors.apiError, 503);
	}

	// 7. Claude stream → SSE. The D1 block is written and AWAITED before
	// the `done` event so the next message can anchor immediately.
	const messages = validation.request.messages;
	const startedAt = Date.now();
	// Client disconnect arrives as a `cancel()` on the response stream —
	// `request.signal` is not a reliable disconnect signal in Workers. On
	// disconnect the upstream call is aborted and the turn is dropped: an
	// unanswered turn must never enter the chain. Its cost is not lost with it,
	// because the gateway records what it forwarded whether or not this worker
	// stays to hear the answer.
	const upstreamAbort = new AbortController();
	let clientGone = false;
	let controller: ReadableStreamDefaultController<Uint8Array>;

	const write = async (chunk: Uint8Array): Promise<void> => {
		if (clientGone) {
			return;
		}
		try {
			controller.enqueue(chunk);
		} catch {
			clientGone = true;
			upstreamAbort.abort();
		}
	};

	const pump = async (): Promise<void> => {
		let streamedText = '';
		// When the answer's first piece of text arrived: the wait a visitor sees
		// before anything appears, from the call to the model. It goes to the
		// log, not to the record.
		let firstTokenAt: number | null = null;
		const firstTokenMs = () => (firstTokenAt === null ? null : firstTokenAt - startedAt);
		try {
			const result = await streamChatCompletion(
				upstream,
				messages,
				llmsContext,
				{
					onDelta: async (text) => {
						firstTokenAt ??= Date.now();
						streamedText += text;
						await write(sseEvent('delta', { text }));
					},
				},
				upstreamAbort.signal,
			);

			if (clientGone) {
				// The turn is dropped, because an unanswered turn must never enter
				// the chain. Its cost is the gateway's to record, not ours.
				logInfo('chat_aborted', { streamed: streamedText.length });
				return;
			}

			// An answer the model did not finish is not an answer: cut at
			// `claude.maxTokens`, declined, or stopped for a reason this worker does
			// not expect. It stays out of the chain, like an abandoned or an empty
			// turn, and the client is told why in place of `done`, so that it can
			// leave what streamed on screen without keeping it. This comes before
			// the empty check: a turn that reached its length before any text is
			// told as cut short, not as an answer that came out empty.
			if (result.stopReason !== 'end_turn') {
				const reason =
					result.stopReason === 'max_tokens' ? 'length' : result.stopReason === 'refusal' ? 'refusal' : 'other';
				logWarn('chat_incomplete', {
					stop_reason: result.stopReason,
					category: result.refusalCategory,
					streamed: streamedText.length,
					first_token_ms: firstTokenMs(),
				});
				await write(
					sseEvent('incomplete', {
						reason,
						message: reason === 'length' ? tl.errors.answerCutShort : tl.errors.answerIncomplete,
					}),
				);
				return;
			}

			// An empty answer is an unanswered turn, and an unanswered turn must
			// never enter the chain — the same rule the abort above follows.
			// Substituting a fixed apology would write a sentence the model
			// never produced into a tamper-evident record, and since that
			// sentence is a constant, two visitors opening with the same
			// question would hash to the same context and the second would
			// collide on the UNIQUE index.
			const assistantResponse = result.text;
			if (assistantResponse.length === 0) {
				logWarn('chat_empty_response', { model: result.model });
				await write(
					sseEvent('error', { error: { type: 'API_ERROR', message: tl.errors.emptyResponse }, status: 502 }),
				);
				return;
			}

			const prevHash = integrity.kind === 'continuation' ? integrity.anchor.block_hash : null;
			const blockIndex = integrity.kind === 'continuation' ? integrity.anchor.block_index + 1 : 0;
			const chainId = integrity.kind === 'continuation' ? integrity.anchor.chain_id : integrity.chainId;
			const fullContext = [...messages, { role: 'assistant' as const, content: assistantResponse }];

			const block: ConversationBlock = {
				chain_id: chainId,
				block_hash: await hashBlock({
					chainId,
					blockIndex,
					prevHash,
					userMessage: messages[messages.length - 1].content,
					assistantResponse,
				}),
				prev_hash: prevHash,
				block_index: blockIndex,
				context_hash: await hashContextOf(conversation.cid, fullContext),
				user_message: messages[messages.length - 1].content,
				assistant_response: assistantResponse,
				locale: validation.locale,
				model: result.model,
				tokens_in: result.usage.input_tokens,
				tokens_out: result.usage.output_tokens,
				latency_ms: Date.now() - startedAt,
				created_at: Date.now(),
				...readOrigin(request),
			};

			await logConversationBlock(env, block);

			await write(
				sseEvent('done', {
					id: result.id,
					model: result.model,
					usage: result.usage,
					duration_ms: Date.now() - startedAt,
				}),
			);
			logInfo('chat_completed', {
				chain: chainId.slice(0, 12),
				block: blockIndex,
				tokens: result.usage.input_tokens + result.usage.output_tokens,
				first_token_ms: firstTokenMs(),
			});
		} catch (error) {
			const refusal = upstreamRefusal(error);
			// Aborted by the client: leave the chain untouched.
			if (clientGone) {
				logInfo('chat_aborted', { streamed: streamedText.length });
			} else if (refusal !== null) {
				// A ceiling or a credential, reported mid-stream because that is
				// when it arrives: the response has already been opened as SSE by
				// the time the upstream call is made, so there is no status left
				// to send. The client tells these apart by `error.type`. A used-up
				// budget or a refused credential closes the composer instead of
				// inviting a retry that would be refused the same way; a rate
				// limit leaves it open, with a sentence that asks for another
				// try in a moment.
				// The log is told the reason read here beside the status, the type
				// and the code it was read from: if a future version of the SDK
				// wraps them differently, the line is what shows it.
				const told = describeRefusal(error);
				const data = { reason: refusal.reason, ...told.data };
				if (OPERATORS.includes(refusal.reason)) {
					logError('upstream_refused', told.message, data);
				} else {
					logWarn('upstream_refused', { message: told.message, ...data });
				}
				const rateLimited = refusal.type === 'RATE_LIMITED';
				await write(
					sseEvent('error', {
						error: { type: refusal.type, message: rateLimited ? tl.errors.agentBusy : tl.errors.agentUnavailable },
						status: rateLimited ? 429 : 503,
					}),
				);
			} else {
				const failure = describeFailure(error);
				logError('chat_failed', failure.message, failure.data);
				await write(sseEvent('error', { error: { type: 'API_ERROR', message: tl.errors.apiError }, status: 500 }));
			}
		} finally {
			try {
				controller.close();
			} catch {
				// Already closed by the client's disconnect.
			}
		}
	};

	const stream = new ReadableStream<Uint8Array>({
		start(streamController) {
			controller = streamController;
			// Tied to the stream's lifetime, not the request's: if the client
			// disconnects, `cancel` below stops the work.
			void pump();
		},
		cancel() {
			clientGone = true;
			upstreamAbort.abort();
			// Nothing else to settle here. This worker keeps no running total to
			// flush, and the handler takes no ExecutionContext, so anything left
			// in flight would be dropped anyway — what the turn cost is recorded
			// by the gateway, which saw the request regardless.
		},
	});

	return new Response(stream, {
		status: 200,
		headers: { ...sseHeaders(), ...corsHeaders(request, env) },
	});
}
