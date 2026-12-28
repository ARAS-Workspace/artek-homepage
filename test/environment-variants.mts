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
 * Other settings of the environment.
 *
 * The other suites call the worker as the configuration pins it: production,
 * the default key alias, and a gateway that is either whole or not there at
 * all. The worker reads three settings those runs do not move, and each one
 * changes what it does: the alias of the key the gateway is asked to use, the
 * gateway address a token is worth nothing without, and the development mode
 * that lets the local origins in. This file calls the worker once with each.
 * Its last part reads what wrangler.jsonc gives the deployed worker.
 *
 * It runs the way every suite here does (see harness.mts).
 *
 * Usage:
 *   npm test -- test/environment-variants.mts
 */

import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, test } from 'vitest';

import { CONFIG } from '../src/config';
import type { Env } from '../src/types';

import {
  ALLOWED_ORIGIN,
  ANSWERED,
  CHAT,
  DATABASE,
  WITH_GATEWAY,
  allowOrigin,
  ask,
  call,
  chat,
  expect,
  hello,
  refused,
  same,
  seen,
  turn,
  upstream,
  user,
} from './harness.mts';
import type { ModelRequest } from './harness.mts';

beforeAll(async () => {
  await applyD1Migrations(DATABASE, env.TEST_MIGRATIONS);
});

// A call to an address the harness does not answer was refused where it was
// made. Here it also fails the run, whatever the tests made of it.
afterAll(() => {
  expect(upstream.strays.length === 0, `the worker called out: ${upstream.strays.join(', ')}`);
});

describe('1. The gateway — its key alias and its address', () => {
  test('the gateway is asked for the key alias the environment names', async () => {
    const bindings: Env = { ...WITH_GATEWAY, CF_AIG_KEY_ALIAS: 'suite-other-key' };
    const r = await turn([user(ask('Takma ad'))], { bindings });
    expect(ANSWERED.test(r.names), seen(r));
    const { headers } = upstream.modelRequests.at(-1) as ModelRequest;
    same(headers['cf-aig-byok-alias'], 'suite-other-key', 'cf-aig-byok-alias');
  });

  test('an empty key alias asks the gateway for the key named default', async () => {
    const bindings: Env = { ...WITH_GATEWAY, CF_AIG_KEY_ALIAS: '' };
    const r = await turn([user(ask('Boş takma ad'))], { bindings });
    expect(ANSWERED.test(r.names), seen(r));
    const { headers } = upstream.modelRequests.at(-1) as ModelRequest;
    same(headers['cf-aig-byok-alias'], 'default', 'cf-aig-byok-alias');
  });

  test('a gateway token with no gateway address is 503, and the model is not called', async () => {
    const bindings: Env = { ...WITH_GATEWAY, ANTHROPIC_BASE_URL: '' };
    const before = { context: upstream.contextRequests.length, model: upstream.modelRequests.length };
    refused(await chat(hello, { bindings }), 503, 'AGENT_UNAVAILABLE');
    same(upstream.contextRequests.length - before.context, 0, 'context requests');
    same(upstream.modelRequests.length - before.model, 0, 'model requests');
  });
});

describe('2. Development — the local origins are let in', () => {
  test('in development the development origins are allowed too', async () => {
    const development: Env = { ...env, ENVIRONMENT: 'development' };
    for (const origin of [...CONFIG.cors.devOrigins, ALLOWED_ORIGIN]) {
      const r = await call(CHAT, { method: 'OPTIONS', origin, bindings: development });
      same(r.status, 204, `status for ${origin}`);
      same(allowOrigin(r), origin, `Allow-Origin for ${origin}`);
    }
  });

  test('the development origins are the three local addresses, and no other is let in', async () => {
    const named = ['https://localhost:5173', 'http://localhost:5173', 'http://localhost:8789'];
    same(CONFIG.cors.devOrigins.join(' '), named.join(' '), 'development origins');
    const development: Env = { ...env, ENVIRONMENT: 'development' };
    const r = await call(CHAT, { method: 'OPTIONS', origin: 'http://localhost:3000', bindings: development });
    same(r.status, 204, 'status');
    same(allowOrigin(r), '', 'Allow-Origin for a local origin outside the list');
  });
});

describe('3. The deployed worker — what wrangler.jsonc gives it', () => {
  test('the model is reached through the gateway of this site, with the key it stores under `default`', () => {
    const vars = JSON.parse(env.TEST_WRANGLER_VARS) as Record<string, string>;
    const address = /^https:\/\/gateway\.ai\.cloudflare\.com\/v1\/[0-9a-f]{32}\/artektc-site\/anthropic$/;
    expect(address.test(vars.ANTHROPIC_BASE_URL), `ANTHROPIC_BASE_URL is ${vars.ANTHROPIC_BASE_URL}`);
    same(vars.CF_AIG_KEY_ALIAS, 'default', 'CF_AIG_KEY_ALIAS');
  });

  test('it has no address but the one the dashboard gives it, it keeps its logs, and it writes to one database', () => {
    const deployed = JSON.parse(env.TEST_WRANGLER_DEPLOYED) as Record<string, unknown>;
    same(deployed.workersDev, false, 'workers_dev');
    same(deployed.previewUrls, false, 'preview_urls');
    same(deployed.logs, true, 'observability');
    same(String(deployed.databases), 'AI_LOGS_DB artek-ai-logs 5f0cb837-169d-46ab-9709-277e4a795f86', 'databases');
  });
});
