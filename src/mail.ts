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
 * answer; an auto-reply that fails is logged and the form still counts as
 * sent.
 */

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
 * Sends both emails. Returns whether the notification went out.
 * @example if (!(await sendContactEmails(env, recipients, data))) return 500;
 */
export async function sendContactEmails(env: Env, recipients: string[], data: ContactRequest): Promise<boolean> {
	const resend = new Resend(env.RESEND_API_KEY);
	const t = getTranslations(data.locale);

	try {
		const { error } = await resend.emails.send({
			from: `${CONFIG.email.fromNameContactForm} <${CONFIG.email.fromAddress}>`,
			to: recipients,
			replyTo: data.email,
			subject: `${CONFIG.email.subjectPrefix} ${data.subject}`,
			html: generateContactEmail(data),
		});
		if (error) {
			logError('notification_failed', error.message, { name: error.name });
			return false;
		}
	} catch (error) {
		logError('notification_failed', error);
		return false;
	}

	// In development the auto-reply goes to a Resend test address, never to
	// the address the form named.
	const isDevelopment = env.ENVIRONMENT === 'development';
	const autoReplyRecipient = isDevelopment ? CONFIG.email.devAutoReplyEmail : data.email;
	if (isDevelopment) {
		logInfo('auto_reply_redirected', { to: autoReplyRecipient });
	}

	try {
		const { error } = await resend.emails.send({
			from: `${CONFIG.email.fromNameAutoReply} <${CONFIG.email.fromAddress}>`,
			to: autoReplyRecipient,
			subject: t.email.autoReplySubject,
			html: generateAutoReplyEmail(data),
		});
		if (error) {
			logError('auto_reply_failed', error.message, { name: error.name });
		}
	} catch (error) {
		logError('auto_reply_failed', error);
	}

	return true;
}
