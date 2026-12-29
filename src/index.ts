// SPDX-License-Identifier: AGPL-3.0-or-later
// noinspection JSUnusedGlobalSymbols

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

/**
 * ARTEK Mail Worker — the contact form of artek.tc
 *
 * Pipeline (order is load-bearing):
 *   CORS/preflight → method (405) → Content-Type (400) → declared-length fast
 *   path + size-bounded body read (413) → JSON (400) → validation (400) →
 *   Turnstile (403) → Resend key and recipients (500) → notification (500) →
 *   auto-reply into the queue → 200. The auto-reply is sent from the queue,
 *   and its failure is only logged.
 *
 * Every answer is JSON in the shape the site's ContactForm reads and carries
 * the CORS headers. Messages after the body is read follow the form's locale.
 * The ones before it are protocol errors a browser running the form never
 * sees, and stay in English.
 */

import { CONFIG } from './config';
import { preflightResponse } from './cors';
import { parseRecipientEmails, queueAutoReply, sendAutoReply, sendNotification } from './mail';
import { getTranslations } from './translations';
import { verifyTurnstileToken } from './turnstile';
import { readJsonBody } from './utils/body';
import { logError } from './utils/logging';
import { jsonResponse } from './utils/response';
import { validateContactRequest } from './validation/request';
import type { AutoReply, Env } from './types';

export default {
	async fetch(request, env): Promise<Response> {
		try {
			if (request.method === 'OPTIONS') {
				return preflightResponse(request, env);
			}
			if (request.method !== 'POST') {
				return jsonResponse(request, env, { error: 'Method not allowed' }, 405, { Allow: 'POST, OPTIONS' });
			}

			const contentType = request.headers.get('Content-Type') ?? '';
			if (!contentType.includes('application/json')) {
				return jsonResponse(request, env, { error: 'Content-Type must be application/json' }, 400);
			}

			if (declaresOversizedBody(request)) {
				return jsonResponse(request, env, { error: 'Request body too large' }, 413);
			}
			const body = await readJsonBody(request, CONFIG.validation.maxRequestBodySize);
			if (!body.ok) {
				return body.reason === 'too-large'
					? jsonResponse(request, env, { error: 'Request body too large' }, 413)
					: jsonResponse(request, env, { error: 'Invalid JSON in request body' }, 400);
			}

			// Awaited, not just returned: `return promise` leaves the try block
			// before the promise settles, so a rejection would bypass the catch
			// below and the CORS headers its answer carries.
			return await handleContact(request, env, body.value);
		} catch (error) {
			logError('unhandled_error', error);
			return jsonResponse(request, env, { error: 'Internal server error' }, 500);
		}
	},

	/**
	 * The auto-replies that are not out yet, one at a time. One that Resend may
	 * take later goes back and waits, longer each time, and is given up after
	 * the last try.
	 */
	async queue(batch, env): Promise<void> {
		for (const message of batch.messages) {
			const isLater = await sendAutoReply(env, message.body);
			const wait = CONFIG.email.autoReplyWaits[message.attempts - 1];
			if (isLater && wait !== undefined) {
				message.retry({ delaySeconds: wait });
				continue;
			}
			if (isLater) {
				logError('auto_reply_given_up', 'no try went through', { attempts: message.attempts });
			}
			message.ack();
		}
	},
} satisfies ExportedHandler<Env, AutoReply>;

/**
 * Whether the client declared a body larger than the cap.
 *
 * A fast path only. `Content-Length` is a client-supplied hint and is simply
 * absent on a chunked upload, so nothing is trusted to it — the cap that
 * actually holds is applied while the body is read, in `readJsonBody`. What
 * this buys is refusing an oversized request without reading it.
 */
function declaresOversizedBody(request: Request): boolean {
	const declared = Number.parseInt(request.headers.get('Content-Length') ?? '', 10);
	return Number.isFinite(declared) && declared > CONFIG.validation.maxRequestBodySize;
}

async function handleContact(request: Request, env: Env, rawBody: unknown): Promise<Response> {
	const result = validateContactRequest(rawBody);
	if (!result.valid) {
		return jsonResponse(request, env, { error: result.error }, 400);
	}

	const data = result.request;
	const t = getTranslations(data.locale);

	const clientIp = request.headers.get('CF-Connecting-IP') ?? 'unknown';
	if (!(await verifyTurnstileToken(env, data.turnstileToken, clientIp))) {
		return jsonResponse(request, env, { error: t.errors.securityVerificationFailed }, 403);
	}

	if (!env.RESEND_API_KEY) {
		logError('resend_not_configured', 'RESEND_API_KEY is not configured');
		return jsonResponse(request, env, { error: t.errors.internalServerError }, 500);
	}
	const recipients = parseRecipientEmails(env.RECIPIENT_EMAILS);
	if (recipients.length === 0) {
		logError('recipients_not_configured', 'RECIPIENT_EMAILS is not configured or empty');
		return jsonResponse(request, env, { error: t.errors.internalServerError }, 500);
	}

	if (!(await sendNotification(env, recipients, data))) {
		return jsonResponse(request, env, { error: t.errors.emailSendFailed }, 500);
	}
	await queueAutoReply(env, data);

	return jsonResponse(request, env, { success: true, message: t.success.messageSent }, 200);
}
