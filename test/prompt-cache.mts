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
 * The prompt cache.
 *
 * The site block of a language is the same for every visitor, so one cache
 * entry serves them all. It is cached for an hour, and every read renews it:
 * the first turn after an hour of quiet writes it, and the turns within the
 * hour, the same visitor's and the next ones', read it. The site is not warmed
 * in advance. The request's top-level breakpoint caches the conversation so
 * far for five minutes, and every request tells the gateway its price, with
 * the one-hour write at 4 USD per million, so that the gateway's spending caps
 * count what is billed. This file holds those settings on the request.
 *
 * It runs the way every suite here does (see harness.mts).
 *
 * Usage:
 *   npm test -- test/prompt-cache.mts
 */

import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, test } from 'vitest';

import { ANSWERED, DATABASE, WITH_GATEWAY, ask, expect, same, seen, turn, upstream, user } from './harness.mts';
import type { Message, ModelRequest } from './harness.mts';

/** The price, written out here as it was chosen. */
const PRICE =
  '{"per_token_in":0.000002,"per_token_out":0.00001,"per_cache_read_token":0.0000001,"per_cache_write_token":0.000004}';

const answering = (messages: Message[], locale?: string) => turn(messages, { locale, bindings: WITH_GATEWAY });
const sentLast = () => upstream.modelRequests.at(-1) as ModelRequest;

beforeAll(async () => {
  await applyD1Migrations(DATABASE, env.TEST_MIGRATIONS);
});

// A call to an address the harness does not answer was refused where it was
// made. Here it also fails the run, whatever the tests made of it.
afterAll(() => {
  expect(upstream.strays.length === 0, `the worker called out: ${upstream.strays.join(', ')}`);
});

describe('1. The site block for an hour, the conversation for five minutes', () => {
  test('the site block is cached for an hour, and the request carries a breakpoint of its own', async () => {
    const r = await answering([user(ask('Önbellek'))]);
    expect(ANSWERED.test(r.names), seen(r));
    const { body } = sentLast();
    same(JSON.stringify(body.system[1].cache_control), '{"type":"ephemeral","ttl":"1h"}', 'the site block');
    same(body.system[0].cache_control, undefined, 'the instructions');
    same(JSON.stringify(body.cache_control), '{"type":"ephemeral"}', 'the top-level breakpoint');
  });
});

describe('2. The price the gateway counts', () => {
  test('every request tells the gateway its price, the one-hour write at 4 USD per million', async () => {
    for (const locale of ['tr', 'en']) {
      const r = await answering([user(ask(locale === 'tr' ? 'Fiyat' : 'Price'))], locale);
      expect(ANSWERED.test(r.names), seen(r));
      same(sentLast().headers['cf-aig-custom-cost'], PRICE, `cf-aig-custom-cost (${locale})`);
    }
  });
});
