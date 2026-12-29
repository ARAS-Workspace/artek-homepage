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
 * ARTEK Mail Worker Configuration
 */

export const CONFIG = {
	email: {
		/**
		 * Email address used for sending emails
		 * @example from: `ARTEK <${CONFIG.email.fromAddress}>`
		 */
		fromAddress: 'contactform@notifications.artek.tc',

		/**
		 * Display name for contact form notifications
		 * @example from: `${CONFIG.email.fromNameContactForm} <${CONFIG.email.fromAddress}>`
		 */
		fromNameContactForm: 'ARTEK Contact Form',

		/**
		 * Display name for auto-reply emails
		 * @example from: `${CONFIG.email.fromNameAutoReply} <${CONFIG.email.fromAddress}>`
		 */
		fromNameAutoReply: 'ARTEK',

		/**
		 * Subject prefix for contact notifications
		 * @example subject: `${CONFIG.email.subjectPrefix} ${data.subject}`
		 */
		subjectPrefix: '[ARTEK Contact]',

		/**
		 * Development test email for auto-reply
		 * Used in development to avoid sending emails to real users
		 * @example const autoReplyRecipient = isDevelopment ? CONFIG.email.devAutoReplyEmail : data.email
		 */
		devAutoReplyEmail: 'delivered+auto-reply@resend.dev',

		/**
		 * How long Resend may take over the notification before the form is
		 * answered that it could not be sent.
		 * @example signal: AbortSignal.timeout(CONFIG.email.notificationTimeoutMs)
		 */
		notificationTimeoutMs: 10_000,

		/**
		 * How long the queue may take over an auto-reply. The visitor waits
		 * for it, and the team has the form by then.
		 * @example AbortSignal.timeout(CONFIG.email.queueTimeoutMs)
		 */
		queueTimeoutMs: 5_000,

		/**
		 * How long Resend may take over one try of the auto-reply.
		 * @example signal: AbortSignal.timeout(CONFIG.email.autoReplyTimeoutMs)
		 */
		autoReplyTimeoutMs: 20_000,

		/**
		 * How long an auto-reply Resend could not take waits before each new
		 * try, in seconds. With the tries themselves they stay under the hour
		 * the queue keeps a message for, and there is one for each retry
		 * wrangler.jsonc allows (max_retries).
		 * @example message.retry({ delaySeconds: CONFIG.email.autoReplyWaits[0] })
		 */
		autoReplyWaits: [30, 120, 300, 600, 1_200],
	},

	/**
	 * CORS — origin allowlist (never wildcard)
	 */
	cors: {
		/**
		 * Origins allowed in every environment: the two addresses of the site,
		 * and the two addresses of its Pages project (production and the preview
		 * branch). Each is named whole; no other name under pages.dev is let in.
		 * @example if (CONFIG.cors.allowedOrigins.includes(origin))
		 */
		allowedOrigins: ['https://www.artek.tc', 'https://artek.tc', 'https://artek.pages.dev', 'https://preview.artek.pages.dev'],

		/**
		 * Extra origins allowed only when ENVIRONMENT === 'development': the
		 * site's development server and this worker's own `wrangler dev` port.
		 * @example [...CONFIG.cors.allowedOrigins, ...CONFIG.cors.devOrigins]
		 */
		devOrigins: ['https://localhost:5173', 'http://localhost:5173', 'http://localhost:8788'],

		/**
		 * Preflight cache lifetime in seconds
		 * @example 'Access-Control-Max-Age': String(CONFIG.cors.maxAgeSeconds)
		 */
		maxAgeSeconds: 86400,
	},

	/**
	 * Turnstile server-side verification
	 */
	turnstile: {
		/**
		 * Hostnames a solved challenge may report: the same four addresses the
		 * CORS allowlist names. Not checked in development, where the dummy keys
		 * report a placeholder hostname.
		 * @example CONFIG.turnstile.expectedHostnames.includes(data.hostname)
		 */
		expectedHostnames: ['www.artek.tc', 'artek.tc', 'artek.pages.dev', 'preview.artek.pages.dev'],

		/**
		 * How long siteverify may take before the challenge is treated as
		 * unverified (403, the visitor can retry).
		 * @example signal: AbortSignal.timeout(CONFIG.turnstile.timeoutMs)
		 */
		timeoutMs: 5_000,
	},

	/**
	 * Request limits. Lengths count characters of the trimmed value.
	 */
	validation: {
		/**
		 * Largest request body kept, in bytes. A larger one is read to its end
		 * and refused (utils/body.ts). Every field at its limit fits well
		 * inside it.
		 * @example await readJsonBody(request, CONFIG.validation.maxRequestBodySize)
		 */
		maxRequestBodySize: 32 * 1024,

		name: { min: 2, max: 100 },
		email: { max: 254 },
		phone: { max: 40 },
		company: { max: 200 },
		subject: { min: 3, max: 200 },
		message: { min: 10, max: 5000 },
	},

	/**
	 * Localization
	 */
	localization: {
		supportedLocales: ['tr', 'en'],
		defaultLocale: 'tr',
	},
} as const;
