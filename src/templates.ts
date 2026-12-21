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

/**
 * Email HTML templates for ARTEK Contact Form
 */

import type { ContactRequest } from './types';
import contactNotificationTemplateTR from './templates/tr/contact-notification.html';
import contactNotificationTemplateEN from './templates/en/contact-notification.html';
import autoReplyTemplateTR from './templates/tr/auto-reply.html';
import autoReplyTemplateEN from './templates/en/auto-reply.html';

const HTML_ESCAPES: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#039;',
};

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text: string): string {
	return text.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
}

/**
 * Replace placeholders in template.
 *
 * The value goes in through a function. Given as a string, `replace` reads
 * `$&`, `` $` `` and `$'` in it as patterns and copies parts of the template
 * into the email in their place, and a visitor's text may contain them.
 */
function replacePlaceholders(template: string, replacements: Record<string, string>): string {
	let result = template;
	for (const [key, value] of Object.entries(replacements)) {
		result = result.replace(new RegExp(`{{${key}}}`, 'g'), () => value);
	}
	return result;
}

/**
 * Generate contact notification email (sent to ARTEK)
 */
export function generateContactEmail(data: ContactRequest): string {
	// Select template based on locale
	const template = data.locale === 'tr' ? contactNotificationTemplateTR : contactNotificationTemplateEN;

	// Format phone and company (show "-" if not provided)
	const phone = data.phone ? escapeHtml(data.phone) : '-';
	const company = data.company ? escapeHtml(data.company) : '-';

	// Format timestamp
	const timestamp = new Date().toLocaleString('tr-TR', {
		timeZone: 'Europe/Istanbul',
		dateStyle: 'long',
		timeStyle: 'short',
	});

	// Replace dynamic placeholders only
	const replacements = {
		NAME: escapeHtml(data.name),
		EMAIL: escapeHtml(data.email),
		PHONE: phone,
		COMPANY: company,
		SUBJECT: escapeHtml(data.subject),
		MESSAGE: escapeHtml(data.message).replace(/\n/g, '<br>'),
		TIMESTAMP: timestamp,
	};

	return replacePlaceholders(template, replacements);
}

/**
 * Generate auto-reply email (sent to user)
 */
export function generateAutoReplyEmail(data: ContactRequest): string {
	// Select template based on locale
	const template = data.locale === 'tr' ? autoReplyTemplateTR : autoReplyTemplateEN;

	// Replace dynamic placeholders only
	const replacements = {
		NAME: escapeHtml(data.name),
		SUBJECT: escapeHtml(data.subject),
	};

	return replacePlaceholders(template, replacements);
}
