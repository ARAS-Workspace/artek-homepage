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
 * Type definitions for ARTEK Mail Worker
 */

import type { Locale } from './translations';

export interface Env {
	// Secrets
	RESEND_API_KEY: string;
	TURNSTILE_SECRET_KEY: string;
	/** Comma-separated list of the addresses that receive the form. */
	RECIPIENT_EMAILS: string;

	/** The auto-replies that are not out yet. */
	AUTO_REPLIES: Queue<AutoReply>;

	/** Set to 'development' in .dev.vars only; production leaves it unset. */
	ENVIRONMENT?: 'development' | 'production';
}

/**
 * The form as the worker accepts it: every field validated and trimmed.
 * The site's ContactForm sends these names.
 */
export interface ContactRequest {
	name: string;
	email: string;
	phone?: string;
	company?: string;
	subject: string;
	message: string;
	turnstileToken: string;
	locale: Locale;
}

/** What is kept of a form until its auto-reply is out: where it goes and in which language, and nothing else. */
export interface AutoReply {
	/** The same for every try, by which Resend sends one mail however often it is asked. */
	id: string;
	to: string;
	locale: Locale;
}

/** The body of a successful answer, as the site's ContactForm reads it. */
export interface SuccessBody {
	success: true;
	message: string;
}

/** The body of a refusal: the site's ContactForm shows `error` as it is. */
export interface ErrorBody {
	error: string;
}

export interface TurnstileVerifyResponse {
	'success': boolean;
	'hostname'?: string;
	'error-codes'?: string[];
}
