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

/**
 * The session's own counter.
 *
 * Every chat request that carries a valid session token is counted against
 * that token by the Rate Limiting binding SESSION_RATE_LIMITER, whose limit
 * and window wrangler.jsonc gives: eight requests in sixty seconds. The
 * gateway's rate limit is one for the whole site; this one keeps a single
 * session from using it up.
 *
 * The key is the token's SHA-256, in hex. The counter tells sessions apart by
 * it, and the token itself is never handed to the binding. A session has one
 * token: written any other way it is refused before it is counted
 * (session/token.ts). Two tokens issued in the same second are the same token
 * and share a count.
 *
 * Cloudflare keeps the count for the window, in each of its locations, and
 * not exactly: a burst can let more requests through than the limit. Nothing
 * is stored by this worker.
 */

const encoder = new TextEncoder();

/**
 * Whether the session holding `token` may send one more chat request now.
 * @example if (!(await withinSessionRate(env.SESSION_RATE_LIMITER, bearer))) { ... }
 */
export async function withinSessionRate(limiter: RateLimit, token: string): Promise<boolean> {
	const digest = await crypto.subtle.digest('SHA-256', encoder.encode(token));
	const key = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
	const { success } = await limiter.limit({ key });
	return success;
}
