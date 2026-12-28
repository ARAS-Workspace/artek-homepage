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
import type { ContactRequest, Env } from './types';

/**
 * The two emails a form sends through Resend: the notification to the
 * recipients, then the auto-reply to the visitor. Only the first decides the
 * answer. The auto-reply is sent after the visitor has been answered; one that
 * fails is logged and the form still counts as sent.
 *
 * Each has a time limit, and the log is told of a failure by its name and its
 * status. What Resend says of it in words stays out: it can quote an address.
 * A mail that ran out of time is told as one: Resend's client gives it the name
 * it gives a request that could not be made.
 */

/** Tell the log why a mail did not go out: `limit` is the signal that ended it if it took too long. */
function logFailure(event: string, error: { name: string; statusCode: number | null }, limit: AbortSignal): void {
	const reason = limit.aborted ? 'timed out' : 'refused';
	logError(event, reason, { name: limit.aborted ? 'timeout' : error.name, status: error.statusCode });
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
		const { error } = await new Resend(env.RESEND_API_KEY).emails.send(
			{
				from: `${CONFIG.email.fromNameContactForm} <${CONFIG.email.fromAddress}>`,
				to: recipients,
				replyTo: data.email,
				subject: `${CONFIG.email.subjectPrefix} ${data.subject}`,
				html: generateContactEmail(data),
			},
			{ signal: limit },
		);
		if (error) {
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
 * Sends the auto-reply. It never throws: nobody waits for it, and a failure is
 * the log's to tell.
 * @example ctx.waitUntil(sendAutoReply(env, data));
 */
export async function sendAutoReply(env: Env, data: ContactRequest): Promise<void> {
	// In development the auto-reply goes to a Resend test address, never to
	// the address the form named.
	const isDevelopment = env.ENVIRONMENT === 'development';
	const autoReplyRecipient = isDevelopment ? CONFIG.email.devAutoReplyEmail : data.email;
	if (isDevelopment) {
		logInfo('auto_reply_redirected', { to: autoReplyRecipient });
	}

	const limit = AbortSignal.timeout(CONFIG.email.autoReplyTimeoutMs);
	try {
		const { error } = await new Resend(env.RESEND_API_KEY).emails.send(
			{
				from: `${CONFIG.email.fromNameAutoReply} <${CONFIG.email.fromAddress}>`,
				to: autoReplyRecipient,
				subject: getTranslations(data.locale).email.autoReplySubject,
				html: generateAutoReplyEmail(data.locale),
			},
			{ signal: limit },
		);
		if (error) {
			logFailure('auto_reply_failed', error, limit);
		}
	} catch (error) {
		logError('auto_reply_failed', error);
	}
}
