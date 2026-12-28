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
 * Faults inside the worker.
 *
 * Two things can go wrong inside the worker that are nobody's request: a
 * handler can throw, and the block of an answered turn can fail to be
 * written. The worker owes the same in both. The visitor is told, in the
 * shape every other refusal has, and nothing is claimed that did not happen:
 * no token, and no `done` for a turn that is not on record.
 *
 * It runs the way every suite here does (see harness.mts). A handler is made
 * to throw by calling the worker without its signing key, which is what a
 * deployment that lost the secret would be: the runtime refuses a key of no
 * length, inside the handler, on both endpoints. A block is made unwritable
 * by asking one conversation twice: the fake answers it the same way both
 * times, and the database holds one row for a conversation (migrations/0001).
 *
 * Usage:
 *   npm test -- test/faults-inside.mts
 */

import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, test } from 'vitest';

import type { Env } from '../src/types';

import {
  ALLOWED_ORIGIN,
  ANSWERED,
  CHAT,
  CONVERSATION,
  DATABASE,
  SESSION,
  SITE_HOSTNAME,
  WITH_GATEWAY,
  allowOrigin,
  ask,
  call,
  countBlocks,
  english,
  expect,
  hello,
  message,
  mintToken,
  openSession,
  refused,
  same,
  seen,
  turkish,
  turn,
  upstream,
  user,
} from './harness.mts';
import type { Verdict } from './harness.mts';

beforeAll(async () => {
  await applyD1Migrations(DATABASE, env.TEST_MIGRATIONS);
});

// A call to an address the harness does not answer was refused where it was
// made. Here it also fails the run, whatever the tests made of it.
afterAll(() => {
  expect(upstream.strays.length === 0, `the worker called out: ${upstream.strays.join(', ')}`);
});

describe('1. A handler that throws — 500, in the envelope', () => {
  // The worker as a deployment that lost its signing key would run it.
  const keyless: Env = { ...env, SESSION_SIGNING_KEY: '' };
  const fromTheSite = { origin: ALLOWED_ORIGIN, bindings: keyless };

  test('a fault inside the chat handler is answered 500 in the envelope, with the allowance', async () => {
    const r = await call(CHAT, { token: mintToken(), body: hello, ...fromTheSite });
    refused(r, 500, 'API_ERROR');
    same(allowOrigin(r), ALLOWED_ORIGIN, 'Allow-Origin');
  });

  test('a fault inside the session handler is answered the same way', async () => {
    const solved: Verdict = { success: true, hostname: SITE_HOSTNAME };
    const r = await openSession(solved, fromTheSite);
    refused(r, 500, 'API_ERROR');
    same(allowOrigin(r), ALLOWED_ORIGIN, 'Allow-Origin');
  });

  test('a fault is told in the language of ?locale, Turkish when there is none', async () => {
    const solved: Verdict = { success: true, hostname: SITE_HOSTNAME };
    const told = {
      en: [
        await call(`${CHAT}?locale=en`, { token: mintToken(), body: hello, ...fromTheSite }),
        await call(`${CONVERSATION}?locale=en`, { token: mintToken(), ...fromTheSite }),
        await openSession(solved, { ...fromTheSite, at: `${SESSION}?locale=en` }),
      ],
      tr: [await call(CHAT, { token: mintToken(), body: hello, ...fromTheSite }), await openSession(solved, fromTheSite)],
    };
    for (const r of [...told.en, ...told.tr]) refused(r, 500, 'API_ERROR');
    for (const r of told.en) english(message(r));
    for (const r of told.tr) turkish(message(r));
  });
});

describe('2. A block that cannot be written — the turn does not end in `done`', () => {
  test('a turn that cannot be recorded ends in an error, never in `done`', async () => {
    const before = await countBlocks();
    const question = ask('Aynı soru');
    const first = await turn([user(question)], { bindings: WITH_GATEWAY });
    const second = await turn([user(question)], { bindings: WITH_GATEWAY });
    expect(ANSWERED.test(first.names), seen(first));
    expect(/^(delta,)+error$/.test(second.names), seen(second));
    same(second.failure.error.type, 'API_ERROR', 'error.type');
    same(second.failure.status, 500, 'status in the event');
    same(await countBlocks(), before + 1, 'blocks written');
  });
});
