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

import { normalizeMessages, normalizeText } from './normalize';
import type { ChainAnchor, ChatMessage, ConversationBlock, Env } from '../types';

/**
 * SHA-256 hash chain over conversation turns (WebCrypto; replaces the
 * reference implementation's keccak256/EIP-712 encoder with the same
 * guarantee — a tampered or fabricated client history cannot anchor).
 *
 * Rules:
 *  - Genesis = exactly 1 message → fresh chain_id (32 random bytes hex).
 *  - Continuation → drop the trailing user message, hash the prior
 *    context, look up D1 `context_hash` (UNIQUE); missing ⇒ violation.
 *  - The context hash starts from the conversation's key: its first link is
 *    the key's conversation id, and every message is hashed onto the link
 *    before it. A history replayed under another key, or under none, reaches
 *    another hash. The key itself is never stored.
 *  - Genesis prev_hash: ZERO_HASH inside the hash input, NULL in D1.
 *  - created_at: Date.now() (epoch milliseconds).
 */

const ZERO_HASH = '0'.repeat(64);
const encoder = new TextEncoder();

async function sha256Hex(input: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', encoder.encode(input));
	return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Hash of a full conversation context (the continuation lookup key), chained
 * from the conversation's key. Explicit field order in every link: the first
 * is {conversation}, each next one {previous, role, content}, the content in
 * normal form (NFC, LF).
 * @example const contextHash = await hashContext(conversation.cid, priorMessages);
 */
export async function hashContext(cid: string, messages: ChatMessage[]): Promise<string> {
	let link = await sha256Hex(JSON.stringify({ conversation: cid }));
	for (const message of normalizeMessages(messages)) {
		link = await sha256Hex(JSON.stringify({ previous: link, role: message.role, content: message.content }));
	}
	return link;
}

/**
 * Hash of one block. Explicit field order: chain_id, block_index, prev_hash,
 * user_message, assistant_response. The two text fields are normalized (NFC,
 * LF) before hashing while D1 stores them verbatim, so re-deriving a block hash
 * from a stored row means normalizing it again first.
 * @example const blockHash = await hashBlock({ chainId, blockIndex, prevHash, userMessage, assistantResponse });
 */
export async function hashBlock(input: {
	chainId: string;
	blockIndex: number;
	prevHash: string | null;
	userMessage: string;
	assistantResponse: string;
}): Promise<string> {
	const payload = JSON.stringify({
		chain_id: input.chainId,
		block_index: input.blockIndex,
		prev_hash: input.prevHash ?? ZERO_HASH,
		user_message: normalizeText(input.userMessage),
		assistant_response: normalizeText(input.assistantResponse),
	});
	return sha256Hex(payload);
}

type IntegrityCheck =
	| { kind: 'genesis'; chainId: string }
	| { kind: 'continuation'; anchor: ChainAnchor }
	| { kind: 'violation' };

/**
 * Classify and verify the client-sent history against D1. The caller has
 * already validated that the last message is a user turn.
 * @example const check = await verifyHistory(env, request.messages, conversation.cid);
 */
export async function verifyHistory(env: Env, messages: ChatMessage[], cid: string): Promise<IntegrityCheck> {
	// Genesis — a single user message anchors a brand new chain.
	if (messages.length === 1) {
		const chainId = [...crypto.getRandomValues(new Uint8Array(32))]
			.map((byte) => byte.toString(16).padStart(2, '0'))
			.join('');
		return { kind: 'genesis', chainId };
	}

	// Continuation — the prior context (everything before the new user
	// message) must already be anchored in D1.
	const priorMessages = messages.slice(0, -1);
	const priorContextHash = await hashContext(cid, priorMessages);

	const anchor = await env.AI_LOGS_DB.prepare(
		'SELECT chain_id, block_hash, block_index FROM conversation_logs WHERE context_hash = ?',
	)
		.bind(priorContextHash)
		.first<ChainAnchor>();

	if (anchor === null) {
		return { kind: 'violation' };
	}

	return { kind: 'continuation', anchor };
}

/**
 * The columns a block is written to. The statement and the values bound to it
 * are both made from this one list, so a value cannot land in another column's
 * place. The last fourteen say where the turn came from (visitor/origin.ts).
 */
const BLOCK_COLUMNS = [
	'chain_id',
	'block_hash',
	'prev_hash',
	'block_index',
	'context_hash',
	'user_message',
	'assistant_response',
	'locale',
	'model',
	'tokens_in',
	'tokens_out',
	'latency_ms',
	'created_at',
	'ip',
	'cf_ray',
	'cf_colo',
	'cf_asn',
	'cf_as_organization',
	'cf_country',
	'cf_region',
	'cf_region_code',
	'cf_city',
	'cf_postal_code',
	'cf_latitude',
	'cf_longitude',
	'cf_timezone',
	'cf_continent',
] as const satisfies readonly (keyof ConversationBlock)[];

const PLACEHOLDERS = BLOCK_COLUMNS.map(() => '?').join(', ');
const INSERT_BLOCK = `INSERT INTO conversation_logs (${BLOCK_COLUMNS.join(', ')}) VALUES (${PLACEHOLDERS})`;

/**
 * INSERT the new block. The caller AWAITS this before emitting the SSE
 * `done` event, so the next request can anchor immediately.
 * @example await logConversationBlock(env, block);
 */
export async function logConversationBlock(env: Env, block: ConversationBlock): Promise<void> {
	await env.AI_LOGS_DB.prepare(INSERT_BLOCK)
		.bind(...BLOCK_COLUMNS.map((column) => block[column]))
		.run();
}
