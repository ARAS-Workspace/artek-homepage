// SPDX-License-Identifier: AGPL-3.0-or-later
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

import Anthropic from '@anthropic-ai/sdk';

import systemPrompt from './prompts/system-prompt.md';
import { dateMessage } from './date';
import { CONFIG } from '../config';
import type { ChatMessage } from '../types';

/**
 * Claude streaming call.
 *
 * `system` carries the persona/guardrails plus the freshly fetched
 * llms-full site content — never the message array, so the integrity
 * chain is unaffected by site updates mid-session.
 *
 * `cache_control` on the last system block caches both blocks together. The
 * model's floor is 512 tokens; the prefix is about 321,000 tokens in Turkish
 * and 263,000 in English (counted 2026-12-24 on the site text of artek main
 * 1328767), far above it.
 *
 * The site block is cached for an hour (CONFIG.cache.siteTtl) and every read
 * renews it: the first turn after an hour of quiet writes it, and the turns
 * within the hour read it. The request's top-level breakpoint caches the
 * conversation so far for five minutes, so the next turn of a conversation
 * reads its history too.
 *
 * No tools. No thinking setting is sent: the model thinks as it does, its
 * thinking is not shown and is not sent back on later turns. The model, the
 * effort, the limit and the instructions are server-fixed from CONFIG and
 * the prompt file. Today's date goes last, in a system message after the
 * conversation (claude/date.ts).
 */

export interface StreamCallbacks {
	/** One raw text delta — forwarded verbatim; byte-identity depends on it. */
	onDelta(text: string): Promise<void> | void;
}

/**
 * Where the model is reached, and with what.
 *
 * Every field is required. The gateway is not an optional accelerator in front
 * of Anthropic — it is where the spend limit, the rate limit and the provider
 * key now live, so a worker that could fall back to calling Anthropic directly
 * would be a worker with no ceiling of any kind. Missing configuration has to
 * stop the request, not quietly bypass the thing that bounds it.
 */
export interface Upstream {
	/** Gateway provider endpoint; the SDK appends `/v1/messages`. */
	baseURL: string;
	/**
	 * Gateway access token. Without it the gateway answers 401 from its own
	 * error body and the request never reaches Anthropic at all — which reads as
	 * an Anthropic key problem and is not one.
	 */
	token: string;
	/** Which stored provider key the gateway should use. */
	keyAlias: string;
}

export interface StreamResult {
	/** Exact concatenation of every delta emitted (logged as-is). */
	text: string;
	id: string;
	model: string;
	/** Final figures, for the conversation record. Nothing is metered here. */
	usage: { input_tokens: number; output_tokens: number };
	/**
	 * Why the model stopped. Anything but `end_turn` means the answer is not
	 * whole: cut at `claude.maxTokens`, declined, or stopped for a reason this
	 * worker does not expect.
	 */
	stopReason: string | null;
	/** The refusal's category when the model declined (`stop_details`), for the log. */
	refusalCategory: string | null;
}

/** What stands in the log in place of a text that is not the worker's to repeat. */
const WITHHELD = 'the text of this error is kept out of the log: it can quote the conversation';

/**
 * What the log is told of a turn that failed: the status, the type, the
 * gateway's own code and the request id, by which the failure can be looked
 * up on the other side.
 *
 * The text of the error stays out when it was written on the other side, or
 * quotes what was read from it: a refusal can repeat the message it refuses,
 * and the parser quotes the piece of an answer it could not read. An error with
 * a status is an answer of the other side, whatever its form: where that is no
 * JSON, the SDK makes the whole of it the text of the error. The lines this
 * worker writes hold nothing a visitor wrote and nothing the model answered.
 * The SDK has one line of its own: it writes a piece of the stream it cannot
 * read to the console, and takes no setting for it.
 * @example const failure = describeFailure(error); logError('chat_failed', failure.message, failure.data);
 */
export function describeFailure(error: unknown): { message: string; data: Record<string, unknown> } {
	const {
		status,
		type,
		requestID,
		error: answered,
		cause,
	} = (error ?? {}) as { status?: unknown; type?: unknown; requestID?: unknown; error?: unknown; cause?: unknown };
	const isQuoting = status !== undefined || answered !== undefined || cause instanceof SyntaxError;
	const message = error instanceof Error ? error.message : String(error);
	return {
		message: isQuoting ? WITHHELD : message,
		data: {
			status,
			type: type ?? undefined,
			code: (answered as { internalCode?: unknown } | undefined)?.internalCode,
			request_id: requestID ?? undefined,
		},
	};
}

/**
 * What the log is told of a refusal: the same, and the sentence of the gateway
 * where the refusal is the gateway's own. That sentence is about the account
 * ("Rate limited"), and one it words anew is seen by it. The provider's is left
 * out: it can repeat what it refuses.
 * @example const told = describeRefusal(error); logWarn('upstream_refused', { message: told.message, ...told.data });
 */
export function describeRefusal(error: unknown): { message: string; data: Record<string, unknown> } {
	const { data } = describeFailure(error);
	const said = new Set(gatewaySentences((error as { error?: unknown } | null)?.error));
	return { message: said.size > 0 ? [...said].join(' / ') : WITHHELD, data };
}

/**
 * What the gateway says in an error body of its own, every sentence of it. None
 * where the body is the provider's.
 *
 * The gateway marks its answers with `success` and has more than one shape for
 * them. Its policies, the spending caps among them, put the sentence into
 * `error.message`. Its older envelope (`AiGatewayError`) has it at the top
 * (`message`, `description`) and in a list (`error[].message`). All of them are
 * read, so a sentence is found wherever the gateway puts it.
 */
export function gatewaySentences(body: unknown): string[] {
	const { success, message, description, error } = (body ?? {}) as Record<string, unknown>;
	if (success !== false) {
		return [];
	}
	const named = (Array.isArray(error) ? error : [error]) as ({ message?: unknown } | null | undefined)[];
	return [message, description, ...named.map((entry) => entry?.message)].filter((said) => typeof said === 'string');
}

/**
 * @example const result = await streamChatCompletion(upstream, messages, llmsContext, callbacks, signal);
 */
export async function streamChatCompletion(
	upstream: Upstream,
	messages: ChatMessage[],
	llmsContext: string,
	callbacks: StreamCallbacks,
	signal: AbortSignal,
): Promise<StreamResult> {
	const client = new Anthropic({
		// This worker holds no Anthropic key: the gateway stores it and attaches
		// it on the way out, so sending one from here would be a second
		// credential travelling for no reason.
		//
		// A null `apiKey` is not enough on its own — the SDK treats an absent
		// credential as a mistake and refuses to build the request ("Could not
		// resolve authentication method"). Omitting the header explicitly, by
		// setting it to null, is how that intent is stated.
		apiKey: null,
		baseURL: upstream.baseURL,
		defaultHeaders: {
			'x-api-key': null,
			'cf-aig-authorization': `Bearer ${upstream.token}`,
			'cf-aig-byok-alias': upstream.keyAlias,
			// A stored key the gateway cannot find is refused (400) rather than
			// paid for from Cloudflare's credits, outside the Anthropic
			// workspace's limit. The gateway's own setting ("Require provider
			// credentials") says the same; the request does not depend on it.
			'cf-aig-no-wholesale': 'true',
			// The gateway's log keeps the request's metadata and not its bodies:
			// the conversation and the site's text stay out of it. The
			// conversation is in D1.
			'cf-aig-collect-log-payload': 'false',
			// The price the gateway's spending caps are to count (CONFIG.cache.customCost).
			'cf-aig-custom-cost': CONFIG.cache.customCost,
		},
		// No retries at all, not just none for 429. The SDK would otherwise retry
		// 429 and 5xx twice with backoff. Behind the gateway a 429 is the spend or
		// rate limit answering and will refuse the retry the same way, only later;
		// a 5xx is worth one more attempt in principle, but the visitor is holding
		// an open stream with nothing on screen, and a failure they can retry
		// themselves beats a wait they cannot see the end of.
		maxRetries: 0,
	});

	const stream = client.messages.stream(
		{
			model: CONFIG.claude.model,
			max_tokens: CONFIG.claude.maxTokens,
			output_config: { effort: CONFIG.claude.effort },
			cache_control: { type: 'ephemeral' },
			system: [
				{ type: 'text', text: systemPrompt },
				{
					type: 'text',
					text: `<site_content>\n${llmsContext}\n</site_content>`,
					cache_control: { type: 'ephemeral', ttl: CONFIG.cache.siteTtl },
				},
			],
			messages: [
				...messages.map((message) => ({ role: message.role, content: message.content })),
				{ role: 'system' as const, content: dateMessage() },
			],
		},
		{ signal },
	);

	// Only the text is followed. Usage used to be tracked event by event so a
	// turn the visitor abandoned could still be charged against a meter this
	// worker kept; the gateway keeps that meter now, and it sees every request
	// whether or not this worker waits for the answer.
	let text = '';
	for await (const event of stream) {
		if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
			text += event.delta.text;
			await callbacks.onDelta(event.delta.text);
		}
	}

	const message = await stream.finalMessage();

	// Total input actually processed: uncached + cache writes + cache reads.
	// Anthropic reports these as three separate counters, and the system blocks
	// land in `cache_creation_input_tokens` on the first request of a cache
	// window — recording only `input_tokens` would under-report the context by
	// thousands of tokens in the conversation record.
	return {
		text,
		id: message.id,
		model: message.model,
		usage: {
			input_tokens:
				message.usage.input_tokens +
				(message.usage.cache_creation_input_tokens ?? 0) +
				(message.usage.cache_read_input_tokens ?? 0),
			output_tokens: message.usage.output_tokens,
		},
		stopReason: message.stop_reason,
		refusalCategory: message.stop_details?.category ?? null,
	};
}
