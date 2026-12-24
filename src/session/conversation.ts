// SPDX-License-Identifier: AGPL-3.0-or-later
/*
 * Copyright (C) 2026 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of emrearas.com.
 *
 * emrearas.com is free software: you can redistribute it and/or modify it
 * under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at your
 * option) any later version. See <https://www.gnu.org/licenses/>.
 */

import { base64urlDecode, base64urlEncode, signPayload } from './token';
import type { ConversationPayload } from '../types';

/**
 * Conversation keys: the key a conversation's integrity chain starts from.
 *
 * Format: base64url(payloadJson) + '.' + base64url(HMAC-SHA-256('conversation.' + base64url(payloadJson))),
 * signed with CONVERSATION_SIGNING_KEY. The shape is the session token's, and
 * two things keep one from passing for the other: the secret is another one,
 * and the signed text begins with the purpose. A key has no expiry: it lives
 * as long as the conversation it opens, across every session the visitor
 * solves on the way.
 */

const encoder = new TextEncoder();

/** What the signed text of a conversation key begins with. */
const PURPOSE = 'conversation.';

/** A conversation id as the worker draws it: a version 4 UUID. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/**
 * Issue a fresh conversation key.
 * @example const { key, payload } = await issueConversationKey(env.CONVERSATION_SIGNING_KEY);
 */
export async function issueConversationKey(
	signingKey: string,
): Promise<{ key: string; payload: ConversationPayload }> {
	const payload: ConversationPayload = {
		cid: crypto.randomUUID(),
		iat: Math.floor(Date.now() / 1000),
	};

	const encodedPayload = base64urlEncode(encoder.encode(JSON.stringify(payload)));
	const signature = await signPayload(PURPOSE + encodedPayload, signingKey);

	return { key: `${encodedPayload}.${base64urlEncode(signature)}`, payload };
}

/**
 * Verify that this worker issued the key: the signature over the purpose and
 * the payload, compared in constant time, before the payload is decoded. A key
 * has no expiry, so nothing about time is checked. Returns the payload or null,
 * which the caller maps to a refusal of the conversation.
 * @example const conversation = await verifyConversationKey(key, env.CONVERSATION_SIGNING_KEY);
 */
export async function verifyConversationKey(key: string, signingKey: string): Promise<ConversationPayload | null> {
	const parts = key.split('.');
	if (parts.length !== 2 || !parts[0] || !parts[1]) {
		return null;
	}
	const [encodedPayload, encodedSignature] = parts;

	const givenSignature = base64urlDecode(encodedSignature);
	if (givenSignature === null || givenSignature.length !== 32) {
		return null;
	}

	const expectedSignature = await signPayload(PURPOSE + encodedPayload, signingKey);
	if (!crypto.subtle.timingSafeEqual(expectedSignature, givenSignature)) {
		return null;
	}

	const payloadBytes = base64urlDecode(encodedPayload);
	if (payloadBytes === null) {
		return null;
	}

	let parsed: unknown;
	try {
		parsed = JSON.parse(new TextDecoder().decode(payloadBytes));
	} catch {
		return null;
	}

	if (typeof parsed !== 'object' || parsed === null) {
		return null;
	}

	const { cid, iat } = parsed as Record<string, unknown>;
	if (typeof cid !== 'string' || !UUID.test(cid) || typeof iat !== 'number') {
		return null;
	}

	return { cid, iat };
}
