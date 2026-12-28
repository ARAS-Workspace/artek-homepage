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

import { CONFIG } from '../config';
import { getTranslations, parseLocale } from '../translations';
import type { Locale, Translations } from '../translations';
import type { ContactRequest } from '../types';

/**
 * Contact form validation, in the order the form shows its fields. The first
 * field that fails decides the answer: the site's ContactForm shows one
 * message, so the worker sends one. Messages follow the request's `locale`;
 * an absent or unknown locale falls back to the default.
 *
 * A required field that is not a string reads as missing. An optional field
 * that is present must be a string. Unknown fields are ignored. Every accepted
 * value is trimmed, and the subject is kept to one line because it ends up in
 * an email header.
 */

export type ValidationResult =
	| { valid: true; request: ContactRequest }
	| { valid: false; error: string; locale: Locale };

const V = CONFIG.validation;

/**
 * An address and nothing beside it. The characters a mail header gives a
 * meaning of its own (a bracket, a quote, a comma, a colon) are refused: with
 * them the field could carry a name to be read beside somebody else's address.
 */
const EMAIL_PATTERN = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]+$/;

/** A string field, trimmed; '' when it is absent or not a string. */
function required(value: unknown): string {
	return typeof value === 'string' ? value.trim() : '';
}

/** An optional field, trimmed; undefined when absent or empty, null when not a string. */
function optional(value: unknown): string | undefined | null {
	if (value === undefined || value === null) {
		return undefined;
	}
	if (typeof value !== 'string') {
		return null;
	}
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * @example const result = validateContactRequest(body.value);
 */
export function validateContactRequest(rawBody: unknown): ValidationResult {
	const isObject = typeof rawBody === 'object' && rawBody !== null && !Array.isArray(rawBody);
	const body = (isObject ? rawBody : {}) as Record<string, unknown>;
	const locale = parseLocale(body.locale);
	const t: Translations = getTranslations(locale);
	const refuse = (error: string): ValidationResult => ({ valid: false, error, locale });

	if (!isObject) {
		return refuse(t.validation.invalidRequest);
	}

	const name = required(body.name);
	if (name.length < V.name.min) return refuse(t.validation.nameMinLength);
	if (name.length > V.name.max) return refuse(t.validation.nameMaxLength);

	const email = required(body.email);
	if (email.length > V.email.max || !EMAIL_PATTERN.test(email)) return refuse(t.validation.invalidEmail);

	const phone = optional(body.phone);
	if (phone === null) return refuse(t.validation.invalidRequest);
	if (phone !== undefined && phone.length > V.phone.max) return refuse(t.validation.phoneMaxLength);

	const company = optional(body.company);
	if (company === null) return refuse(t.validation.invalidRequest);
	if (company !== undefined && company.length > V.company.max) return refuse(t.validation.companyMaxLength);

	const subject = required(body.subject).replace(/[\r\n]+/g, ' ');
	if (subject.length < V.subject.min) return refuse(t.validation.subjectMinLength);
	if (subject.length > V.subject.max) return refuse(t.validation.subjectMaxLength);

	const message = required(body.message);
	if (message.length < V.message.min) return refuse(t.validation.messageMinLength);
	if (message.length > V.message.max) return refuse(t.validation.messageMaxLength);

	const turnstileToken = required(body.turnstileToken);
	if (turnstileToken.length === 0) return refuse(t.validation.captchaMissing);

	return {
		valid: true,
		request: { name, email, phone, company, subject, message, turnstileToken, locale },
	};
}
