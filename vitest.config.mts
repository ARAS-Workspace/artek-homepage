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

import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';
import { experimental_readRawConfig } from 'wrangler';

const here = path.dirname(fileURLToPath(import.meta.url));

/** wrangler.jsonc as wrangler itself reads it. */
const declared = experimental_readRawConfig({ config: path.join(here, 'wrangler.jsonc') }).rawConfig;

/**
 * The worker's tests run inside the Workers runtime, through
 * @cloudflare/vitest-plugin. No server is started and no credentials are read.
 *
 * The plugin takes the worker from wrangler.jsonc: its entry point, its
 * compatibility settings, its D1 binding and its session counter, the rule
 * that makes the system prompt a text module. It also loads a developer's
 * .dev.vars when there is
 * one, which is why every variable the worker reads is pinned below: a name
 * given here wins over that file. Blank counts as unset in the worker.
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
		cloudflareTest(async () => ({
			wrangler: { configPath: './wrangler.jsonc' },
			// D1 and the session counter are the worker's bindings, and both are
			// simulated locally.
			remoteBindings: false,
			miniflare: {
				bindings: {
					// Applied by the suite to the database it is given.
					TEST_MIGRATIONS: await readD1Migrations(path.join(here, 'migrations')),
					// The rate limiters wrangler.jsonc declares, as wrangler reads
					// them, for limits.mts to hold against the eight requests a
					// minute the worker is built for.
					TEST_WRANGLER_RATELIMITS: JSON.stringify(declared.ratelimits ?? []),
					// The crons wrangler.jsonc gives Cloudflare, for
					// record-and-log.mts to hold against CONFIG.records.retentionCron.
					TEST_WRANGLER_CRONS: JSON.stringify(declared.triggers?.crons ?? []),
					// The variables wrangler.jsonc gives the deployed worker, for
					// context-address.mts and environment-variants.mts to hold. The
					// suites run with the ones pinned below.
					TEST_WRANGLER_VARS: JSON.stringify(declared.vars ?? {}),
					// What else wrangler.jsonc says of the deployed worker, for
					// environment-variants.mts: whether it has an address of its own
					// beside the site's, its logs, and its database.
					TEST_WRANGLER_DEPLOYED: JSON.stringify({
						workersDev: declared.workers_dev,
						previewUrls: declared.preview_urls,
						logs: declared.observability?.enabled,
						databases: (declared.d1_databases ?? []).map((one) => `${one.binding} ${one.database_name} ${one.database_id}`),
					}),
					// Generated for the run: the suite signs its session tokens with it.
					SESSION_SIGNING_KEY: randomBytes(32).toString('hex'),
					// Generated for the run as well, and another one: a conversation key
					// is signed with it.
					CONVERSATION_SIGNING_KEY: randomBytes(32).toString('hex'),
					// A placeholder. The only siteverify it is sent to is the one
					// the suites answer themselves.
					TURNSTILE_SECRET_KEY: 'suite-turnstile-placeholder',
					ENVIRONMENT: 'production',
					// No gateway: a worker with no token refuses every turn. The
					// address is a name that resolves nowhere, in place of the one
					// wrangler.jsonc carries.
					CF_AIG_TOKEN: '',
					ANTHROPIC_BASE_URL: 'https://no-gateway.test/anthropic',
					CF_AIG_KEY_ALIAS: 'default',
					LLMS_FULL_BASE_URL: '',
				},
			},
		})),
	],
	test: {
		include: [
			'test/contract.mts',
			'test/session-opening.mts',
			'test/context-address.mts',
			'test/visitor-leaving.mts',
			'test/faults-inside.mts',
			'test/environment-variants.mts',
			'test/visitor-origin.mts',
			'test/site-addresses.mts',
			'test/conversation-key.mts',
			'test/answer-incomplete.mts',
			'test/model-and-prompt.mts',
			'test/prompt-cache.mts',
			'test/limits.mts',
			'test/record-and-log.mts',
		],
		reporters: process.env.GITHUB_ACTIONS ? ['tree', 'github-actions'] : ['tree'],
	},
});
