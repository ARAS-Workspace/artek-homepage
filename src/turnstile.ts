// SPDX-License-Identifier: AGPL-3.0-or-later
/*
 * Copyright (C) 2025-2026 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of artek.tc.
 *
 * artek.tc is free software: you can redistribute it and/or modify it
 * under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at your
 * option) any later version. See <https://www.gnu.org/licenses/>.
 */

import { CONFIG } from './config';
import { logError, logWarn } from './utils/logging';
import type { Env, TurnstileVerifyResponse } from './types';

/**
 * Cloudflare Turnstile server-side verification (siteverify).
 * Sends secret + response + remoteip; requires `success`
 * AND an allowlisted response `hostname` (skipped in development, where
 * dummy keys report placeholder hostnames). Fails closed on network errors
 * and when siteverify takes longer than CONFIG.turnstile.timeoutMs.
 * @see https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
 */

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** What siteverify says of the secret itself, not of the visitor: no form can be sent until it is mended. */
const SECRET_REFUSED = ['missing-input-secret', 'invalid-input-secret'];

/**
 * @example if (!(await verifyTurnstileToken(env, token, clientIp))) return 403;
 */
export async function verifyTurnstileToken(env: Env, token: string, remoteIp: string): Promise<boolean> {
	try {
		const response = await fetch(SITEVERIFY_URL, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				secret: env.TURNSTILE_SECRET_KEY,
				response: token,
				remoteip: remoteIp,
			}),
			signal: AbortSignal.timeout(CONFIG.turnstile.timeoutMs),
		});

		const data = (await response.json()) as TurnstileVerifyResponse;

		if (!data.success) {
			const errorCodes = data['error-codes'] ?? [];
			if (errorCodes.some((code) => SECRET_REFUSED.includes(code))) {
				logError('turnstile_secret_refused', "Turnstile does not take this worker's secret", { errorCodes });
			} else {
				logWarn('turnstile_rejected', { errorCodes });
			}
			return false;
		}

		const isDevelopment = env.ENVIRONMENT === 'development';
		const hostnameAllowed =
			isDevelopment ||
			(typeof data.hostname === 'string' &&
				(CONFIG.turnstile.expectedHostnames as readonly string[]).includes(data.hostname));

		if (!hostnameAllowed) {
			logWarn('turnstile_hostname_mismatch', { hostname: data.hostname ?? null });
			return false;
		}

		return true;
	} catch (error) {
		logWarn('turnstile_siteverify_unreachable', { message: error instanceof Error ? error.message : String(error) });
		return false;
	}
}
