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

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';
import { experimental_readRawConfig } from 'wrangler';

const here = path.dirname(fileURLToPath(import.meta.url));

/** wrangler.jsonc as wrangler itself reads it. */
const declared = experimental_readRawConfig({ config: path.join(here, 'wrangler.jsonc') }).rawConfig;

/**
 * How long the queue holds a message is a setting of the queue, and no file of
 * the worker carries it. The deploy workflow writes it and the two guides
 * create the queue with it, each by this option of wrangler.
 */
const queueTimes = Object.fromEntries(
	['.github/workflows/deploy-mail-worker.yml', 'README.md', 'README_EN.md'].map((file) => {
		const text = readFileSync(path.join(here, file), 'utf8');
		return [file, [...text.matchAll(/--message-retention-period-secs (\d+)/g)].map(([, seconds]) => Number(seconds))];
	}),
);

/**
 * The worker's tests run inside the Workers runtime, through
 * @cloudflare/vitest-plugin. No server is started and no credentials are read.
 *
 * The plugin takes the worker from wrangler.jsonc: its entry point, its
 * compatibility settings, its queue, and the rule that makes the mails'
 * templates text modules. It also loads a developer's .dev.vars when there is
 * one, which is why every variable the worker reads is pinned below: a name
 * given here wins over that file.
 *
 * The plugin pins miniflare to one exact version, and so does wrangler. The
 * two are upgraded together, to releases that name the same miniflare, or a
 * second runtime is installed beside the first.
 *
 * The suites are listed by name. test/harness.mts is what they share and is
 * not one of them.
 *
 * The tree reporter lists every section and every test. On GitHub the second
 * reporter turns a failure into an annotation on the run.
 */
export default defineConfig({
	plugins: [
		cloudflareTest({
			wrangler: { configPath: './wrangler.jsonc' },
			// The queue is the worker's one binding, and it is simulated locally.
			remoteBindings: false,
			miniflare: {
				bindings: {
					// For environment.mts and auto-reply-queue.mts to hold.
					TEST_WRANGLER: JSON.stringify(declared),
					TEST_QUEUE_TIMES: JSON.stringify(queueTimes),
					// Placeholders. The only Resend and the only siteverify they are
					// sent to are the ones the suites answer themselves.
					RESEND_API_KEY: 'suite-resend-placeholder',
					TURNSTILE_SECRET_KEY: 'suite-turnstile-placeholder',
					// Written the way a hand writes them: a space, and a comma too many.
					RECIPIENT_EMAILS: 'first@team.test, second@team.test,',
					ENVIRONMENT: 'production',
					// Resend's client reads these two by itself. Blank counts as unset.
					RESEND_BASE_URL: '',
					RESEND_DEBUG: '',
				},
			},
		}),
	],
	test: {
		include: [
			'test/contract.mts',
			'test/security-check.mts',
			'test/mail-content.mts',
			'test/auto-reply-queue.mts',
			'test/resend-answers.mts',
			'test/log.mts',
			'test/environment.mts',
		],
		reporters: process.env.GITHUB_ACTIONS ? ['tree', 'github-actions'] : ['tree'],
	},
});
