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
 * The worker's surroundings: development, and what wrangler.jsonc gives the
 * deployed worker.
 *
 * The other suites call the worker as production. ENVIRONMENT is set in a
 * developer's .dev.vars alone, and it opens three things that are closed in
 * production. So what is held here is also that the deployed worker is not
 * given it, and that a worker without it follows the rules of production.
 *
 * Usage:
 *   npm test -- test/environment.mts
 */

import { env } from 'cloudflare:workers';
import { describe, test } from 'vitest';

import { CONFIG } from '../src/config';
import type { Env } from '../src/types';

import { FORM, SITE, call, header, same, submit } from './harness.mts';

const DEVELOPMENT: Partial<Env> = { ENVIRONMENT: 'development' };

describe('1. Development', () => {
	test("the local addresses are let in beside the site's, and no other", async () => {
		same(CONFIG.cors.devOrigins, ['https://localhost:5173', 'http://localhost:5173', 'http://localhost:8788'], 'cors.devOrigins');
		for (const origin of [...CONFIG.cors.devOrigins, SITE]) {
			const r = await call({ method: 'OPTIONS', origin, bindings: DEVELOPMENT });
			same(header(r, 'access-control-allow-origin'), origin, 'Allow-Origin');
		}
		const other = await call({ method: 'OPTIONS', origin: 'http://localhost:3000', bindings: DEVELOPMENT });
		same(header(other, 'access-control-allow-origin'), '', 'Allow-Origin of another local address');
	});

	test('the address a challenge was solved on is not looked at, and the challenge still has to be solved', async () => {
		const turnstile = { success: true, hostname: 'example.com' };
		same((await submit({}, { turnstile, bindings: DEVELOPMENT })).status, 200, 'status');
		same(
			(await submit({}, { turnstile: { ...turnstile, success: false }, bindings: DEVELOPMENT })).status,
			403,
			'status of one that was not solved',
		);
	});

	test("the reply goes to Resend's test address and never to the one in the form", async () => {
		const r = await submit({}, { bindings: DEVELOPMENT });
		same(
			r.queued.map(({ to }) => to),
			['delivered+auto-reply@resend.dev'],
			'whom the reply goes to',
		);
		same(
			r.log.map(({ event, to }) => [event, to]),
			[['auto_reply_redirected', 'delivered+auto-reply@resend.dev']],
			'the log',
		);
	});
});

describe('2. No ENVIRONMENT, as in production', () => {
	test('the rules of production hold', async () => {
		const bindings: Partial<Env> = { ENVIRONMENT: undefined };
		for (const origin of CONFIG.cors.devOrigins) {
			same(header(await call({ method: 'OPTIONS', origin, bindings }), 'access-control-allow-origin'), '', `Allow-Origin of ${origin}`);
		}
		same(
			(await submit({}, { turnstile: { success: true, hostname: 'example.com' }, bindings })).status,
			403,
			'status of a challenge solved elsewhere',
		);
		same(
			(await submit({}, { bindings })).queued.map(({ to }) => to),
			[FORM.email],
			'whom the reply goes to',
		);
	});
});

describe('3. The deployed worker — what wrangler.jsonc gives it', () => {
	const declared = JSON.parse(env.TEST_WRANGLER) as Record<string, unknown>;

	test('it has its name, no address but the one the dashboard gives it, and it keeps its logs', () => {
		same(declared.name, 'artek-mail-worker', 'name');
		same([declared.workers_dev, declared.preview_urls], [false, false], 'workers_dev and preview_urls');
		same([declared.route, declared.routes], [undefined, undefined], 'route and routes');
		same(declared.observability, { enabled: true }, 'observability');
	});

	test('it is given no variable: its secrets are in Cloudflare, and ENVIRONMENT is for development alone', () => {
		same([declared.vars, declared.env], [undefined, undefined], 'vars and env');
	});
});
