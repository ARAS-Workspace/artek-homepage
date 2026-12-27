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
 * Where the site context is read from.
 *
 * Every turn begins with the worker reading the site's llms-full text, in the
 * conversation's language, and handing it to the model. contract.mts follows
 * that read against an address of the suite's own, and says what happens when
 * the context cannot be had. This file is about the address and the request
 * themselves: the site, when the worker is given no other address; a trailing
 * slash on the one it is given; a read that is asked for fresh; and the five
 * seconds each try is allowed.
 *
 * It runs the way every suite here does (see harness.mts). The site is never
 * called: its address is answered by the harness, and only for the turns that
 * ask for it.
 *
 * Usage:
 *   npm test -- test/context-address.mts
 */

import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, test } from 'vitest';

import type { Env } from '../src/types';

import {
  ALLOWED_ORIGIN,
  ANSWERED,
  DATABASE,
  UPSTREAM,
  WITH_GATEWAY,
  ask,
  expect,
  onTheSiteItself,
  refused,
  same,
  seen,
  turn,
  upstream,
  user,
  withShortLimits,
} from './harness.mts';

beforeAll(async () => {
  await applyD1Migrations(DATABASE, env.TEST_MIGRATIONS);
});

// A call to an address the harness does not answer was refused where it was
// made. Here it also fails the run, whatever the tests made of it.
afterAll(() => {
  expect(upstream.strays.length === 0, `the worker called out: ${upstream.strays.join(', ')}`);
});

describe('1. The address — the site, unless the worker is given another', () => {
  test('with no address of its own the context is read from the site', async () => {
    // Unset and blank are the same thing to the worker.
    for (const [what, address] of [['unset', undefined], ['blank', '']] as const) {
      const bindings: Env = { ...WITH_GATEWAY, LLMS_FULL_BASE_URL: address };
      const before = upstream.contextCalls.length;
      const r = await onTheSiteItself(() => turn([user(ask('Adres'))], { bindings }));
      expect(ANSWERED.test(r.names), `${what}: ${seen(r)}`);
      const asked = upstream.contextCalls.slice(before).map((call) => call.url).join();
      same(asked, `${ALLOWED_ORIGIN}/tr/llms-full.txt`, `the address asked when the variable is ${what}`);
    }
  });

  test('the site is read in the language of the conversation', async () => {
    // The test above asked in Turkish, the default. This one names the other text.
    const bindings: Env = { ...WITH_GATEWAY, LLMS_FULL_BASE_URL: undefined };
    const before = upstream.contextCalls.length;
    const r = await onTheSiteItself(() => turn([user(ask('Address'))], { bindings, locale: 'en' }));
    expect(ANSWERED.test(r.names), seen(r));
    const asked = upstream.contextCalls.slice(before).map((call) => call.url).join();
    same(asked, `${ALLOWED_ORIGIN}/en/llms-full.txt`, 'the address asked for an English conversation');
  });

  test('a trailing slash on the address is not doubled', async () => {
    const bindings: Env = { ...WITH_GATEWAY, LLMS_FULL_BASE_URL: `${UPSTREAM}/` };
    const before = upstream.contextRequests.length;
    const r = await turn([user(ask('Eğik çizgi'))], { bindings });
    expect(ANSWERED.test(r.names), seen(r));
    same(upstream.contextRequests.slice(before).join(), '/tr/llms-full.txt', 'the path asked');
  });

  test('the deployed worker reads the preview of this site', () => {
    // The turns above are given their variables by the suite. These are the
    // ones wrangler.jsonc deploys. When the site goes to production its
    // LLMS_FULL_BASE_URL line is taken out, and the name and the address here
    // with it.
    const deployed = JSON.parse(env.TEST_WRANGLER_VARS) as Record<string, string>;
    same(Object.keys(deployed).sort().join(), 'ANTHROPIC_BASE_URL,CF_AIG_KEY_ALIAS,LLMS_FULL_BASE_URL', 'wrangler.jsonc vars');
    same(deployed.LLMS_FULL_BASE_URL, 'https://preview.artek.pages.dev', 'the site wrangler.jsonc names');
  });
});

describe('2. The request — fresh, and with a limit', () => {
  test('the context is asked for fresh, never from a cache', async () => {
    const before = upstream.contextCalls.length;
    const r = await turn([user(ask('Taze'))], { bindings: WITH_GATEWAY });
    expect(ANSWERED.test(r.names), seen(r));
    same(upstream.contextCalls.slice(before).map((call) => call.cache).join(), 'no-store', 'cache');
  });

  test('each try at the context is given five seconds, and a site that stays silent is a 503', async () => {
    const before = { context: upstream.contextRequests.length, model: upstream.modelRequests.length };
    upstream.contextMode = 'silent';
    try {
      const silent = () => turn([user(ask('Sessiz'))], { bindings: WITH_GATEWAY });
      const { answer, limits } = await withShortLimits(silent);
      same(limits.join(), '5000,5000', 'limits asked for, in ms');
      same(upstream.unlimited.join(), '', 'calls left with no limit');
      refused(answer, 503, 'API_ERROR');
      same(upstream.contextRequests.length - before.context, 2, 'context requests');
      same(upstream.modelRequests.length - before.model, 0, 'model requests');
    } finally {
      upstream.contextMode = 'ok';
    }
  });
});
