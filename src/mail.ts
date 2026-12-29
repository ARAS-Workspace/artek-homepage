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

import { Resend } from 'resend';
import { CONFIG } from './config';
import { generateAutoReplyEmail, generateContactEmail } from './templates';
import { getTranslations } from './translations';
import { logError, logInfo } from './utils/logging';
import type { AutoReply, ContactRequest, Env } from './types';

/**
 * The two emails a form sends through Resend: the notification to the
 * recipients, then the auto-reply to the visitor. Only the first decides the
 * answer. The auto-reply is put into a queue and sent from there, and tried
 * again when Resend cannot take it; one that fails is logged and the form still
 * counts as sent.
 *
 * Each has a time limit, and the log is told of a failure by its name and its
 * status. What Resend says of it in words stays out: it can quote an address.
 * A mail that ran out of time is told as one: Resend's client gives it the name
 * it gives a request that could not be made.
 */

/** What Resend's client hands on as the error: the JSON of the answer as it came, which can be `null` or lack either field. */
type Failure = { name?: string; statusCode?: number | null } | null;

/** Tell the log why a mail did not go out: `limit` is the signal that ended it if it took too long. */
function logFailure(event: string, error: Failure, limit: AbortSignal): void {
	const reason = limit.aborted ? 'timed out' : 'refused';
	logError(event, reason, { name: limit.aborted ? 'timeout' : error?.name, status: error?.statusCode });
}

/**
 * Whether Resend refused a mail, so that another try would be refused as well:
 * it answered with a 4xx. A 429 is no refusal but about the moment, and neither
 * is the 409 it gives while an earlier try with the same id is under way. An
 * answer without a status is not taken for one: a gateway before Resend can
 * write its own.
 */
function isRefusal(error: Failure): boolean {
	const status = error?.statusCode ?? 0;
	return status >= 400 && status < 500 && status !== 429 && error?.name !== 'concurrent_idempotent_requests';
}

/**
 * Recipients from the comma-separated RECIPIENT_EMAILS secret.
 * @example const recipients = parseRecipientEmails(env.RECIPIENT_EMAILS);
 */
export function parseRecipientEmails(emails: string | undefined): string[] {
	return (emails ?? '')
		.split(',')
		.map((email) => email.trim())
		.filter((email) => email.length > 0);
}

/**
 * Sends the notification. Returns whether it went out.
 * @example if (!(await sendNotification(env, recipients, data))) return 500;
 */
export async function sendNotification(env: Env, recipients: string[], data: ContactRequest): Promise<boolean> {
	const limit = AbortSignal.timeout(CONFIG.email.notificationTimeoutMs);
	try {
		const { data: sent, error } = await new Resend(env.RESEND_API_KEY).emails.send(
			{
				from: `${CONFIG.email.fromNameContactForm} <${CONFIG.email.fromAddress}>`,
				to: recipients,
				replyTo: data.email,
				subject: `${CONFIG.email.subjectPrefix} ${data.subject}`,
				html: generateContactEmail(data),
			},
			{ signal: limit },
		);
		// By what was sent, not by the error: that can be `null` for a mail that is not out.
		if (!sent) {
			logFailure('notification_failed', error, limit);
			return false;
		}
	} catch (error) {
		logError('notification_failed', error);
		return false;
	}
	return true;
}

/**
 * Puts the auto-reply into the queue it is sent from. It never throws: the team
 * has the form by then, and the visitor is told so either way.
 * @example await queueAutoReply(env, data);
 */
export async function queueAutoReply(env: Env, data: ContactRequest): Promise<void> {
	// In development the auto-reply goes to a Resend test address, never to
	// the address the form named.
	const isDevelopment = env.ENVIRONMENT === 'development';
	const to = isDevelopment ? CONFIG.email.devAutoReplyEmail : data.email;
	if (isDevelopment) {
		logInfo('auto_reply_redirected', { to });
	}

	const limit = AbortSignal.timeout(CONFIG.email.queueTimeoutMs);
	const late = new Promise<never>((_, reject) => {
		limit.addEventListener('abort', () => reject(limit.reason));
	});
	try {
		await Promise.race([env.AUTO_REPLIES.send({ id: crypto.randomUUID(), to, locale: data.locale }), late]);
	} catch (error) {
		logError('auto_reply_not_queued', error);
	}
}

/**
 * Sends an auto-reply. Returns whether it is worth another try: Resend that is
 * busy, down or too slow may take it later, and one that refuses it will not. It
 * never throws.
 * @example const isLater = await sendAutoReply(env, message.body);
 */
export async function sendAutoReply(env: Env, reply: AutoReply): Promise<boolean> {
	const limit = AbortSignal.timeout(CONFIG.email.autoReplyTimeoutMs);
	try {
		const { data: sent, error } = await new Resend(env.RESEND_API_KEY).emails.send(
			{
				from: `${CONFIG.email.fromNameAutoReply} <${CONFIG.email.fromAddress}>`,
				to: reply.to,
				subject: getTranslations(reply.locale).email.autoReplySubject,
				html: generateAutoReplyEmail(reply.locale),
			},
			{ signal: limit, idempotencyKey: `auto-reply/${reply.id}` },
		);
		if (sent) {
			return false;
		}
		logFailure('auto_reply_failed', error, limit);
		return !isRefusal(error);
	} catch (error) {
		logError('auto_reply_failed', error);
		return true;
	}
}
