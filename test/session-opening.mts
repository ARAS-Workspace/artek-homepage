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
 * How a session opens.
 *
 * The chat endpoint takes a signed token or answers 401, and POST
 * /api/v1/session is where a token is issued: the worker hands Turnstile the
 * challenge a visitor solved, and what Turnstile says decides. contract.mts
 * follows the requests that are refused before Turnstile is asked. This file
 * is what comes after: what Turnstile is asked, what the worker makes of each
 * answer, and the token it issues — its format, the gate it opens and the
 * fifteen minutes it lasts.
 *
 * It runs the way every suite here does (see harness.mts): the worker's
 * handler is called in place, inside the Workers runtime, with the bindings
 * vitest.config.mts pins. Turnstile itself is never asked. Its siteverify
 * address is answered by the harness for the length of one request, with the
 * answer the test names, and the secret it is sent is the placeholder the
 * configuration pins.
 *
 * The worker these tests call has no gateway, so a first message that gets
 * past the session gate is answered 503. That is how a token is shown to open
 * the gate: 503 where a token that did not hold would be 401.
 *
 * Usage:
 *   npm test -- test/session-opening.mts
 */

import { createHmac } from 'node:crypto';

import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, test, vi } from 'vitest';

import type { Env } from '../src/types';

import {
  ALLOWED_ORIGIN,
  CHALLENGE,
  CHAT,
  SIGNING_KEY,
  SITE_HOSTNAME,
  allowOrigin,
  b64url,
  call,
  english,
  expect,
  header,
  hello,
  message,
  openSession,
  refused,
  same,
  turkish,
  upstream,
  withShortLimits,
} from './harness.mts';
import type { Called, SiteverifyRequest, Verdict } from './harness.mts';

/** A visitor's address, from the range kept for documentation. */
const VISITOR = '203.0.113.7';

/** Turnstile's answer to a challenge solved on the site. */
const solved: Verdict = { success: true, hostname: SITE_HOSTNAME };

/** What the worker answers when a session opens. */
interface Opened {
  token: string;
  expiresAt: number;
}

/** What a token carries (src/session/token.ts), read back out of it. */
interface Payload {
  iat: number;
  exp: number;
}

const openedBy = (r: Called) => JSON.parse(r.text) as Opened;

// A call to an address the harness does not answer was refused where it was
// made. Here it also fails the run, whatever the tests made of it.
afterAll(() => {
  expect(upstream.strays.length === 0, `the worker called out: ${upstream.strays.join(', ')}`);
});

describe('1. A solved challenge — Turnstile is asked, and a token comes back', () => {
  let answered: Called;
  let opened: Opened;
  let asked: SiteverifyRequest[];

  // One session, opened once. The tests below each read a part of it.
  beforeAll(async () => {
    const before = upstream.siteverifyRequests.length;
    answered = await openSession(solved, { headers: { 'CF-Connecting-IP': VISITOR } });
    asked = upstream.siteverifyRequests.slice(before);
    opened = answered.status === 200 ? openedBy(answered) : { token: '', expiresAt: 0 };
  });

  test('a solved challenge is answered 200 with a token and its expiry', () => {
    same(answered.status, 200, 'status');
    same(header(answered, 'content-type'), 'application/json; charset=utf-8', 'Content-Type');
    same(Object.keys(opened).sort().join(), 'expiresAt,token', 'fields');
    expect(typeof opened.token === 'string' && opened.token !== '', 'token is not a string');
    expect(Number.isInteger(opened.expiresAt), `expiresAt ${opened.expiresAt}`);
  });

  test("Turnstile is asked once, with the secret, the challenge and the visitor's address", () => {
    // The harness answers siteverify at its own address and nowhere else, so
    // a request it received is a request that was made there.
    same(asked.length, 1, 'siteverify requests');
    const [{ contentType, body }] = asked;
    same(contentType, 'application/json', 'Content-Type');
    same(Object.keys(body).sort().join(), 'remoteip,response,secret', 'fields');
    same(body.response, CHALLENGE, 'response');
    same(body.remoteip, VISITOR, 'remoteip');
    // A secret is judged without being printed.
    expect(body.secret === env.TURNSTILE_SECRET_KEY, 'secret is not TURNSTILE_SECRET_KEY');
  });

  test("the token is the documented one, signed with the worker's key, its expiry in milliseconds", () => {
    const parts = opened.token.split('.');
    same(parts.length, 2, 'parts');
    const [encoded, signature] = parts;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString()) as Payload;
    same(Object.keys(payload).sort().join(), 'exp,iat', 'payload fields');
    const whole = Number.isInteger(payload.iat) && Number.isInteger(payload.exp);
    expect(whole, `iat ${payload.iat}, exp ${payload.exp}`);
    const ours = b64url(createHmac('sha256', SIGNING_KEY).update(encoded).digest());
    expect(signature === ours, 'the token is not signed with SESSION_SIGNING_KEY');
    same(opened.expiresAt, payload.exp * 1000, 'expiresAt');
  });

  test('the token opens the session gate at once', async () => {
    refused(await call(CHAT, { token: opened.token, body: hello }), 503, 'AGENT_UNAVAILABLE');
  });

  test('a session opened from the site carries its allowance, another origin gets none', async () => {
    const ours = await openSession(solved, { origin: ALLOWED_ORIGIN });
    same(ours.status, 200, 'status');
    same(allowOrigin(ours), ALLOWED_ORIGIN, 'Allow-Origin');
    same(header(ours, 'vary'), 'Origin', 'Vary');
    const theirs = await openSession(solved, { origin: 'https://example.com' });
    same(theirs.status, 200, 'status for another origin');
    same(allowOrigin(theirs), '', 'Allow-Origin for another origin');
    same(header(theirs, 'vary'), 'Origin', 'Vary for another origin');
  });
});

describe('2. Fifteen minutes — a session lasts that long and no longer', () => {
  // A whole second, away from today. The worker's clock is pinned to it for
  // the length of the test: the token it issues and the gate it keeps both
  // read Date.now().
  const ISSUED = Date.UTC(2031, 4, 17, 9, 30, 0);
  // Said here and not read from the configuration: fifteen minutes is what a
  // visitor is given, wherever the worker keeps the number.
  const LIFETIME = 900_000;

  test('a session lasts its fifteen minutes and not a second more', async () => {
    const clock = vi.spyOn(Date, 'now');
    try {
      clock.mockReturnValue(ISSUED);
      const issued = await openSession(solved);
      same(issued.status, 200, 'status');
      const { token } = openedBy(issued);

      clock.mockReturnValue(ISSUED + LIFETIME - 1);
      const inItsLastSecond = await call(CHAT, { token, body: hello });
      clock.mockReturnValue(ISSUED + LIFETIME);
      const atTheEnd = await call(CHAT, { token, body: hello });

      refused(inItsLastSecond, 503, 'AGENT_UNAVAILABLE');
      refused(atTheEnd, 401, 'SESSION_INVALID');
    } finally {
      clock.mockRestore();
    }
  });
});

describe("3. Turnstile's answer decides — 403 when the challenge does not hold", () => {
  test('a challenge Turnstile rejects is 403, in the language of the body', async () => {
    // The hostname is the site's own on purpose: with another one the hostname
    // rule would refuse this answer too, and `success` would go unjudged.
    const rejected: Verdict = {
      'success': false,
      'hostname': SITE_HOSTNAME,
      'error-codes': ['invalid-input-response'],
    };
    const tr = await openSession(rejected);
    const en = await openSession(rejected, { locale: 'en' });
    refused(tr, 403, 'TURNSTILE_FAILED');
    refused(en, 403, 'TURNSTILE_FAILED');
    turkish(message(tr));
    english(message(en));
    // The button beneath the sentence asks for another check. A page loaded anew
    // would take an answer that is not finished off the screen.
    expect(/yeniden deneyin/.test(message(tr)) && !/yenile/.test(message(tr)), `the visitor is told: ${message(tr)}`);
    expect(/try again/.test(message(en)) && !/refresh|reload/.test(message(en)), `the visitor is told: ${message(en)}`);
  });

  test('a challenge solved on another hostname is 403', async () => {
    refused(await openSession({ success: true, hostname: 'example.com' }), 403, 'TURNSTILE_FAILED');
  });

  test('in development any hostname is accepted', async () => {
    const development: Env = { ...env, ENVIRONMENT: 'development' };
    const r = await openSession({ success: true, hostname: 'example.com' }, { bindings: development });
    same(r.status, 200, 'status');
  });
});

describe('4. A Turnstile that does not answer — the session is refused', () => {
  test('a siteverify that cannot be reached refuses the session', async () => {
    refused(await openSession('unreachable'), 403, 'TURNSTILE_FAILED');
  });

  test('siteverify is given five seconds, and one that outlasts them refuses the session', async () => {
    const { answer, limits } = await withShortLimits(() => openSession('silent'));
    same(limits.join(), '5000', 'limits asked for, in ms');
    same(upstream.unlimited.join(), '', 'calls left with no limit');
    refused(answer, 403, 'TURNSTILE_FAILED');
  });
});
