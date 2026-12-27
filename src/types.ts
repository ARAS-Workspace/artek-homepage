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

import type { Locale } from './translations';

// ============================================================================
// Worker Environment
// ============================================================================

export interface Env {
	// Bindings
	AI_LOGS_DB: D1Database;
	/**
	 * The session's own counter: eight chat requests in sixty seconds for each
	 * session token (wrangler.jsonc, see session/rate.ts).
	 */
	SESSION_RATE_LIMITER: RateLimit;

	// Secrets
	TURNSTILE_SECRET_KEY: string;
	SESSION_SIGNING_KEY: string;
	CONVERSATION_SIGNING_KEY: string;

	/**
	 * AI Gateway access token — the only credential this worker holds for
	 * reaching the model.
	 *
	 * There is no Anthropic key here. It lives in the gateway, which attaches it
	 * on the way out, so this token is what stands between the internet and that
	 * key: the gateway must be configured as authenticated, or anyone who learns
	 * its URL can spend it.
	 *
	 * Optional in the type and required at runtime — a worker deployed without
	 * it refuses to answer rather than falling back to an unmetered path.
	 */
	CF_AIG_TOKEN?: string;

	// Vars
	ENVIRONMENT?: string;
	/** Gateway provider endpoint; required at runtime, see `CF_AIG_TOKEN`. */
	ANTHROPIC_BASE_URL?: string;
	/** Alias of the provider key stored in the gateway; unset means `default`. */
	CF_AIG_KEY_ALIAS?: string;
	/**
	 * Replaces the site address the llms-full context is read from: the text is
	 * then asked for at `<value>/<locale>/llms-full.txt`. See `llms/context.ts`.
	 */
	LLMS_FULL_BASE_URL?: string;
}

// ============================================================================
// Requests
// ============================================================================

export interface ChatMessage {
	role: 'user' | 'assistant';
	content: string;
}

/**
 * The validated part of a POST /api/v1/chat body. The request also carries
 * `locale`, which is read during validation and travels separately on the
 * result; unknown or legacy fields (stream, max_tokens, temperature,
 * turnstileToken) are ignored rather than rejected.
 */
export interface ChatRequest {
	messages: ChatMessage[];
	/** The conversation key the client keeps beside the conversation (POST /api/v1/conversation). */
	conversation: string;
}

// ============================================================================
// Session Token
// ============================================================================

/** Signed payload: `base64url(json).base64url(hmac-sha256)`. */
export interface SessionPayload {
	/** Issued at, Unix epoch seconds. */
	iat: number;
	/** Expires at, Unix epoch seconds. */
	exp: number;
}

export interface SessionResponse {
	token: string;
	/** Unix epoch milliseconds. */
	expiresAt: number;
}

/** Signed payload of a conversation key: `base64url(json).base64url(hmac-sha256)`. */
export interface ConversationPayload {
	/** The conversation's id (UUID), drawn by the worker. */
	cid: string;
	/** Issued at, Unix epoch seconds. */
	iat: number;
}

export interface ConversationResponse {
	key: string;
}

// ============================================================================
// Errors — envelope kept verbatim from the reference implementation
// ============================================================================

export type ErrorType =
	| 'VALIDATION_ERROR'
	| 'PAYLOAD_TOO_LARGE'
	| 'NOT_FOUND'
	| 'METHOD_NOT_ALLOWED'
	| 'TURNSTILE_FAILED'
	| 'SESSION_INVALID'
	| 'CONVERSATION_FULL'
	| 'AGENT_UNAVAILABLE'
	| 'RATE_LIMITED'
	| 'INTEGRITY_VIOLATION'
	| 'API_ERROR';

export interface ValidationDetail {
	field: string;
	message: string;
}

/** JSON error body: `{ error: { type, message, details? }, status }`. */
export interface ErrorResponseBody {
	error: {
		type: ErrorType;
		message: string;
		details?: ValidationDetail[];
	};
	status: number;
}

// ============================================================================
// SSE Protocol (worker-owned; not Anthropic passthrough, not UI-specific)
// ============================================================================

export interface SseDeltaEvent {
	text: string;
}

/**
 * Sent once the turn is in the chain, which is what makes it the signal the
 * client waits for: transport EOF proves nothing on its own. This site's chat
 * reads only that the event arrived. The fields are the turn's receipt, carried
 * for any client that wants them and for reading a stream by hand.
 */
export interface SseDoneEvent {
	id: string;
	model: string;
	usage: {
		input_tokens: number;
		output_tokens: number;
	};
	duration_ms: number;
}

/**
 * Sent in place of `done` when the model stopped before its answer was whole:
 * it ran into `claude.maxTokens` (`length`), it declined to go on (`refusal`),
 * or it stopped for a reason this worker does not expect (`other`). The turn
 * is not in the chain. A client may leave what streamed on screen, marked as
 * stopped, but must not keep it in the conversation it sends back: the next
 * message would carry a turn the chain does not hold and be refused as a
 * forged history. `message` is the sentence for the visitor, in the
 * conversation's language.
 */
export interface SseIncompleteEvent {
	reason: 'length' | 'refusal' | 'other';
	message: string;
}

export interface SseErrorEvent {
	error: {
		type: ErrorType;
		message: string;
	};
	status: number;
}

// ============================================================================
// Turnstile
// ============================================================================

/** https://developers.cloudflare.com/turnstile/get-started/server-side-validation/ */
export interface TurnstileVerifyResponse {
	'success': boolean;
	'hostname'?: string;
	'error-codes'?: string[];
}

// ============================================================================
// Integrity Chain
// ============================================================================

/** Row subset used for continuation lookup. */
export interface ChainAnchor {
	chain_id: string;
	block_hash: string;
	block_index: number;
}

/**
 * Where a turn came from, as the record holds it: the visitor's address, the
 * id Cloudflare gave the request, and what Cloudflare said of the address when
 * the turn arrived (see `visitor/origin.ts`). A field is null when it did not
 * arrive.
 */
export interface TurnOrigin {
	/** CF-Connecting-IP, as it was sent. */
	ip: string | null;
	/** CF-Ray, Cloudflare's id for the request. */
	cf_ray: string | null;
	/** The data centre that took the request (IATA code). */
	cf_colo: string | null;
	/** The network the address belongs to, and who runs it. */
	cf_asn: number | null;
	cf_as_organization: string | null;
	/** The place Cloudflare puts the address at. */
	cf_country: string | null;
	cf_region: string | null;
	cf_region_code: string | null;
	cf_city: string | null;
	cf_postal_code: string | null;
	cf_latitude: number | null;
	cf_longitude: number | null;
	cf_timezone: string | null;
	cf_continent: string | null;
}

/** One logged conversation turn (see migrations/0001). */
export interface ConversationBlock extends TurnOrigin {
	chain_id: string;
	block_hash: string;
	/** Genesis: null in D1; "0" * 64 inside the canonical hash input. */
	prev_hash: string | null;
	block_index: number;
	context_hash: string;
	user_message: string;
	assistant_response: string;
	locale: Locale;
	model: string;
	tokens_in: number;
	tokens_out: number;
	latency_ms: number;
	/** Unix epoch milliseconds (Date.now()). */
	created_at: number;
}

