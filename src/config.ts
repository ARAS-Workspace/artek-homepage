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
 * artek.tc AI Worker Configuration
 */

export const CONFIG = {
	/**
	 * Anthropic Claude AI Settings
	 */
	claude: {
		/**
		 * Claude model to use: Claude Sonnet 5.6. Asked 46 questions about the
		 * site and read blind against its text, its answers were wrong in one or
		 * two, Claude Haiku 5.5's in 13 to 19 at each effort.
		 * @example model: CONFIG.claude.model
		 */
		model: 'claude-sonnet-5-6',

		/**
		 * Effort: medium. At high the same 46 answers read no better, and the
		 * first token came about three seconds later.
		 * @example output_config: { effort: CONFIG.claude.effort }
		 */
		effort: 'medium',

		/**
		 * Maximum tokens per completion (server-fixed; not client-controllable).
		 *
		 * Claude Sonnet 5.6 always thinks, and its thinking counts toward this
		 * limit. The thinking is neither shown nor sent back on later turns, so only
		 * the answer's text grows the conversation: it is replayed on every later
		 * turn, and the body it grows is what `maxRequestBodySize` ends the
		 * conversation on. A token of answer runs about 5 bytes in English and 2.8
		 * in Turkish.
		 *
		 * An answer that reaches the limit ends in `incomplete` and is not
		 * recorded. Measured on 92 answers to questions about the site, at effort
		 * medium and high, the longest output, thinking included, was 3,321
		 * tokens.
		 * @example max_tokens: CONFIG.claude.maxTokens
		 */
		maxTokens: 8192,

		/**
		 * The time zone of the date the model is told: today in
		 * Türkiye, in a system message after the conversation (claude/date.ts).
		 * @example timeZone: CONFIG.claude.timeZone
		 */
		timeZone: 'Europe/Istanbul',
	},

	/**
	 * The prompt cache.
	 */
	cache: {
		/**
		 * Lifetime of the cached site block: an hour, every read renewing it. The
		 * first turn after an hour of quiet writes it, and the turns within the
		 * hour, the same visitor's and the next ones', read it. The site is not
		 * warmed in advance: the page is used now and then, and most warmings would
		 * be paid for nothing. The conversation after the site block is cached for
		 * the default five minutes by the request's top-level breakpoint.
		 * @example cache_control: { type: 'ephemeral', ttl: CONFIG.cache.siteTtl }
		 */
		siteTtl: '1h',

		/**
		 * The price of a request as the gateway is to count it, in USD per token,
		 * sent in `cf-aig-custom-cost`: Claude Sonnet 5.6's rates with the one-hour
		 * write at 4 USD per million. The gateway's catalog knows only the
		 * five-minute write (2.50), and the gateway's daily and monthly spending
		 * caps count what the gateway counts. The string is the one sent when the
		 * gateway's count was checked.
		 * @example 'cf-aig-custom-cost': CONFIG.cache.customCost
		 */
		customCost:
			'{"per_token_in":0.000002,"per_token_out":0.00001,"per_cache_read_token":0.0000001,"per_cache_write_token":0.000004}',
	},

	/**
	 * The record (conversation_logs in D1)
	 */
	records: {
		/**
		 * Whether the daily run deletes the expired turns. It can be turned off:
		 * a run then deletes nothing and logs that it is off, and the record
		 * keeps every turn, which the privacy notice has to say.
		 * @example if (!CONFIG.records.isEnabled) return;
		 */
		isEnabled: true as boolean,

		/**
		 * Days a turn is kept from when it was written. The daily run deletes
		 * the turns older than this, each by its own age (records/retention.ts).
		 * The privacy notice of the site names it (src/pages/kvkk).
		 * @example now - CONFIG.records.keepDays * DAY_MS
		 */
		keepDays: 90,

		/**
		 * When the daily run starts: 03:00 UTC, 06:00 in Türkiye. wrangler.jsonc
		 * gives Cloudflare the same expression, and the suite holds the two
		 * against each other.
		 * @example if (controller.cron === CONFIG.records.retentionCron)
		 */
		retentionCron: '0 3 * * *',
	},

	/**
	 * API Endpoints
	 */
	endpoints: {
		/**
		 * Turnstile verification → signed session token
		 * @example if (url.pathname === CONFIG.endpoints.session)
		 */
		session: '/api/v1/session',

		/**
		 * Chat completion (SSE streaming)
		 * @example if (url.pathname === CONFIG.endpoints.chat)
		 */
		chat: '/api/v1/chat',

		/**
		 * Session-gated → signed conversation key, the start of a conversation's chain
		 * @example if (url.pathname === CONFIG.endpoints.conversation)
		 */
		conversation: '/api/v1/conversation',
	},

	/**
	 * CORS — origin allowlist (never wildcard)
	 */
	cors: {
		/**
		 * Origins allowed in every environment: the site under its name and its
		 * bare name, and the two addresses of its Pages project (production and
		 * the preview branch). Each is named whole; no other name under
		 * pages.dev is let in.
		 * @example if (CONFIG.cors.allowedOrigins.includes(origin))
		 */
		allowedOrigins: [
			'https://www.artek.tc',
			'https://artek.tc',
			'https://artek.pages.dev',
			'https://preview.artek.pages.dev',
		],

		/**
		 * Extra origins allowed only when ENVIRONMENT === 'development'
		 * @example [...CONFIG.cors.allowedOrigins, ...CONFIG.cors.devOrigins]
		 */
		devOrigins: ['https://localhost:5173', 'http://localhost:5173', 'http://localhost:8789'],

		/**
		 * Preflight cache lifetime in seconds
		 * @example 'Access-Control-Max-Age': String(CONFIG.cors.maxAgeSeconds)
		 */
		maxAgeSeconds: 86400,
	},

	/**
	 * Request Validation Limits
	 */
	validation: {
		/**
		 * Longest a single VISITOR message may be, in bytes.
		 *
		 * Assistant messages are exempt: they are this worker's own output
		 * replayed back, already bounded at generation by `claude.maxTokens`.
		 * Applying this cap to them made an ordinary English answer refuse the
		 * following request, over a message the visitor never wrote.
		 *
		 * Bytes rather than characters so it can be reasoned about against the
		 * body cap, which is also bytes and is what ends a conversation. Counting
		 * characters here instead would put the two caps in different units, so
		 * the relationship between one message and the conversation it belongs to
		 * would hold for Latin text and drift for everything else. See
		 * `maxRequestBodySize`.
		 *
		 * @example if (role === 'user' && encoder.encode(content).length > CONFIG.validation.maxMessageLength)
		 */
		maxMessageLength: 4096,

		/**
		 * Largest conversation accepted, in bytes — and therefore how long a
		 * conversation may get.
		 *
		 * This is the only length rule. A separate message count used to sit in
		 * front of it, but the two measured the same thing twice: the client
		 * replays the whole conversation on every turn, so the body IS the
		 * conversation, and one cap decides both questions. Reaching it ends that
		 * conversation and the visitor starts a new one; nothing rolls over
		 * silently, because an agent that quietly forgot the first half of a
		 * conversation would be worse than one that says so.
		 *
		 * A full-length exchange is one 4 KB question plus one answer at
		 * `claude.maxTokens` — 10.3 KB in English as measured, about 5.7 KB in
		 * Turkish — so 256 KB is on the order of 18 exchanges in English and 27 in
		 * Turkish, and far more ordinary ones. Raising `maxTokens` shortens
		 * conversations here; the two move together. The figure is in bytes, like `maxMessageLength`, so
		 * the two can be reasoned about together; it holds for a UTF-8 body,
		 * which is what `JSON.stringify` produces, while a client that escapes
		 * every non-ASCII character triples its own payload and meets this cap
		 * sooner.
		 *
		 * @example if (read.reason === 'too-large') // the conversation is full
		 */
		maxRequestBodySize: 262144,

		/**
		 * Most faults a refusal names (`details`). A body at its cap can hold a
		 * hundred thousand of them, and naming each would answer it with many
		 * times its own size.
		 * @example details.slice(0, CONFIG.validation.maxDetails)
		 */
		maxDetails: 20,
	},

	/**
	 * Session (Turnstile verify-once → signed token)
	 */
	session: {
		/**
		 * Session token lifetime in seconds. The privacy notice of the site
		 * names it (src/pages/kvkk).
		 * @example exp: now + CONFIG.session.ttlSeconds
		 */
		ttlSeconds: 900,

		/**
		 * Hostnames accepted from the Turnstile siteverify response: those of
		 * cors.allowedOrigins, name for name. Local development is covered by
		 * its own short-circuit, so this list is production-only on purpose.
		 * @example if (!CONFIG.session.expectedHostnames.includes(data.hostname))
		 */
		expectedHostnames: [
			'www.artek.tc',
			'artek.tc',
			'artek.pages.dev',
			'preview.artek.pages.dev',
		],
	},

	/**
	 * llms-full Context Injection
	 *
	 * Fetched fresh on every message (no caching layer), so a site deploy
	 * reaches the agent immediately — mid-session too. The context lives in
	 * the Claude `system` blocks, never in the message array, so it is
	 * outside the integrity chain and invisible to the client.
	 */
	llms: {
		/**
		 * The site the text is read from, in the language of the conversation:
		 * `<site>/<locale>/llms-full.txt`. The LLMS_FULL_BASE_URL variable,
		 * when set, takes its place (see `llms/context.ts`). The deploy
		 * workflow reads this line too: it asks the site for the text before
		 * the worker is deployed.
		 */
		site: 'https://www.artek.tc',
	},

	/**
	 * Localization Settings
	 */
	localization: {
		/**
		 * Default locale for error messages and responses
		 * @example const locale = parseLocale(body.locale); // falls back to this
		 */
		defaultLocale: 'tr' as 'tr' | 'en',

		/**
		 * Supported locales
		 * @example if (!CONFIG.localization.supportedLocales.includes(locale))
		 */
		supportedLocales: ['tr', 'en'] as const,
	},
} as const;
