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
 * The limits a turn can meet.
 *
 * Two are the gateway's, and they arrive inside the stream, after the
 * response has opened: its budget for the period and its rate limit for the
 * whole site. They are told apart because a visitor is asked to do different
 * things. A used-up budget ends the conversation (AGENT_UNAVAILABLE); a rate
 * passes in a moment, and the visitor is asked to try again (RATE_LIMITED).
 * The gateway names its budget in what it says, and the provider names its own
 * caps and its billing, under a 429 and other codes. Every other 429 is a rate:
 * the gateway's own (code 2003) and the model's.
 *
 * The third is the worker's own. Each session token may send eight chat
 * requests in sixty seconds, counted by the Rate Limiting binding
 * wrangler.jsonc declares and keyed by the token's SHA-256; one more is
 * answered 429 RATE_LIMITED before its body is read. The other suites are
 * called with a counter that lets everything through (harness.mts). This one
 * calls the worker with the declared counter where it says so, and with
 * counters of its own where what the worker asks of a counter is the point.
 *
 * It runs the way every suite here does (see harness.mts).
 *
 * Usage:
 *   npm test -- test/limits.mts
 */

import { createHash, randomUUID } from 'node:crypto';

import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, test } from 'vitest';

import { getTranslations } from '../src/translations';
import type { Env } from '../src/types';
import {
  ALLOWED_ORIGIN,
  ANSWERED,
  CHAT,
  CONVERSATION,
  DATABASE,
  WITH_GATEWAY,
  allowOrigin,
  answeringWith,
  ask,
  call,
  chatBody,
  countBlocks,
  english,
  expect,
  header,
  hello,
  message,
  mintToken,
  otherSpellings,
  refused,
  same,
  seen,
  sleep,
  turkish,
  turn,
  upstream,
  user,
} from './harness.mts';
import type { Called } from './harness.mts';

const TR = getTranslations('tr').errors;
const EN = getTranslations('en').errors;

/** The worker with the suite's gateway and the session counter wrangler.jsonc declares. */
const COUNTED: Env = { ...WITH_GATEWAY, SESSION_RATE_LIMITER: env.SESSION_RATE_LIMITER };

/** A counter of the suite's own: it answers what `allow` says and keeps every key it is asked about. */
function counter(allow: boolean): { keys: string[]; bindings: Env } {
  const keys: string[] = [];
  const limiter: RateLimit = {
    limit: async ({ key }) => {
      keys.push(key);
      return { success: allow };
    },
  };
  return { keys, bindings: { ...WITH_GATEWAY, SESSION_RATE_LIMITER: limiter } };
}

/** A session token no other request has used, so that its count is this test's alone. */
const ownToken = () => mintToken({ suite: randomUUID() });

/** A chat request of the session holding `token`, with a question asked once. */
const asking = (token: string, bindings: Env, body = chatBody([user(ask('Sayaç'))])) =>
  call(CHAT, { token, body, bindings });

const answered = (r: Called) => r.status === 200 && r.text.includes('event: done');

/** What the worker read, asked and wrote so far: context reads, model calls and blocks. */
async function sofar(): Promise<string> {
  return `${upstream.contextRequests.length} ${upstream.modelRequests.length} ${await countBlocks()}`;
}

/**
 * The declared counter's minutes are aligned to the clock. A test that fills
 * one takes a few seconds at most; when the minute is about to turn, it waits
 * for the next one, and it is given the time for that (FILLING).
 */
async function aFreshMinute(): Promise<void> {
  const into = Date.now() % 60_000;
  if (into > 55_000) await sleep(60_000 - into + 250);
}

/** How long a test that fills the declared counter may take, its wait for a fresh minute included. */
const FILLING = 15_000;

beforeAll(async () => {
  await applyD1Migrations(DATABASE, env.TEST_MIGRATIONS);
});

// A call to an address the harness does not answer was refused where it was
// made. Here it also fails the run, whatever the tests made of it.
afterAll(() => {
  expect(upstream.strays.length === 0, `the worker called out: ${upstream.strays.join(', ')}`);
});

describe("1. The gateway's 429 — a used-up budget ends the conversation, a rate passes", () => {
  const failing = (directive: string, locale?: string) =>
    turn([user(ask(`[${directive}] soru`))], { locale, bindings: WITH_GATEWAY });

  test("the gateway's rate limit asks for another try in a moment, in the visitor's language", async () => {
    const tr = await failing('rate');
    same(tr.status, 200, 'status');
    same(tr.names, 'error', 'events');
    same(tr.failure.error.type, 'RATE_LIMITED', 'error.type');
    same(tr.failure.status, 429, 'status in the event');
    same(tr.failure.error.message, TR.agentBusy, 'error.message');
    turkish(tr.failure.error.message);

    const en = await failing('rate', 'en');
    same(en.failure.error.type, 'RATE_LIMITED', 'error.type (en)');
    same(en.failure.error.message, EN.agentBusy, 'error.message (en)');
    english(en.failure.error.message);
  });

  test('a turn the gateway limited is not recorded, and the next one is answered', async () => {
    const before = await countBlocks();
    const limited = await failing('rate');
    same(limited.failure.error.type, 'RATE_LIMITED', 'error.type');
    same(await countBlocks(), before, 'blocks after the limited turn');
    const next = await turn([user(ask('Sonraki'))], { bindings: WITH_GATEWAY });
    expect(ANSWERED.test(next.names), seen(next));
    same(await countBlocks(), before + 1, 'blocks after the next turn');
  });

  test("a 429 the gateway does not explain is a rate as well: the model's own", async () => {
    const r = await failing('429');
    same(r.names, 'error', 'events');
    same(r.failure.error.type, 'RATE_LIMITED', 'error.type');
    same(r.failure.status, 429, 'status in the event');
    same(r.failure.error.message, TR.agentBusy, 'error.message');
  });

  test('a used-up budget ends the conversation: the agent is unavailable', async () => {
    const r = await failing('spend');
    same(r.names, 'error', 'events');
    same(r.failure.error.type, 'AGENT_UNAVAILABLE', 'error.type');
    same(r.failure.status, 503, 'status in the event');
    same(r.failure.error.message, TR.agentUnavailable, 'error.message');
  });

  test("the budget of a policy is told the same way, in the shape the gateway's policies answer with", async () => {
    for (const directive of ['cap', 'listed']) {
      const r = await failing(directive);
      same(r.names, 'error', `events after ${directive}`);
      same(r.failure.error.type, 'AGENT_UNAVAILABLE', `error.type after ${directive}`);
      same(r.failure.status, 503, `status in the event after ${directive}`);
      same(r.failure.error.message, TR.agentUnavailable, `error.message after ${directive}`);
    }
  });

  test("a rate of the provider's stays a rate, whatever the question it repeats says", async () => {
    const r = await turn([user(ask('[429] Spending limit exceeded'))], { bindings: WITH_GATEWAY });
    same(r.failure.error.type, 'RATE_LIMITED', 'error.type');
  });

  test('money that runs out at the provider ends the conversation too, whichever way it is told', async () => {
    for (const directive of ['billing', 'tier', 'limit', 'workspace', 'credit']) {
      const r = await failing(directive);
      same(r.names, 'error', `events after ${directive}`);
      same(r.failure.error.type, 'AGENT_UNAVAILABLE', `error.type after ${directive}`);
      same(r.failure.status, 503, `status in the event after ${directive}`);
      same(r.failure.error.message, TR.agentUnavailable, `error.message after ${directive}`);
    }
    const en = await failing('limit', 'en');
    same(en.failure.error.message, EN.agentUnavailable, 'error.message (en)');
  });

  test('a request the provider refuses for what it holds is still a fault, whatever the question says', async () => {
    for (const said of ['You have reached your specified API usage limits', 'Your credit balance is too low']) {
      const r = await turn([user(ask(`[quoted] ${said}`))], { bindings: WITH_GATEWAY });
      same(r.failure.error.type, 'API_ERROR', `error.type after ${said}`);
      same(r.failure.error.message, TR.apiError, `error.message after ${said}`);
    }
  });

  test('a stored key the gateway cannot find ends the conversation: only the operator can put it back', async () => {
    for (const directive of ['misnamed', 'keyless']) {
      const tr = await failing(directive);
      same(tr.names, 'error', `events after ${directive}`);
      same(tr.failure.error.type, 'AGENT_UNAVAILABLE', `error.type after ${directive}`);
      same(tr.failure.status, 503, `status in the event after ${directive}`);
      same(tr.failure.error.message, TR.agentUnavailable, `error.message after ${directive}`);
      same((await failing(directive, 'en')).failure.error.message, EN.agentUnavailable, `error.message after ${directive} (en)`);
    }
  });

  test("the gateway's other 400s are faults that pass, whatever the question they repeat says", async () => {
    for (const question of ['[unanswered] soru', '[denied] Customer-provided provider credentials are required']) {
      const r = await turn([user(ask(question))], { bindings: WITH_GATEWAY });
      same(r.failure.error.type, 'API_ERROR', `error.type after ${question}`);
      same(r.failure.error.message, TR.apiError, `error.message after ${question}`);
    }
  });

  // What the two sides say, written out: the sentences and the codes the worker
  // reads, in the places and the spellings they may come in.
  const SPENT = 'Spending limit exceeded';
  const KEYLESS = 'Customer-provided provider credentials are required';
  const LIMIT = 'You have reached your specified API usage limits.';
  const CREDIT = 'Your credit balance is too low to access the Anthropic API.';
  const TIER = { error_code: 'enforced_spend_limit_reached' };
  const asGateway = (body: Record<string, unknown>) => ({ success: false, ...body });
  const asProvider = (error: Record<string, unknown>) => ({ type: 'error', error });
  const told = async (status: number, body: unknown) => {
    const r = await answeringWith({ status, body }, () => turn([user(ask('soru'))], { bindings: WITH_GATEWAY }));
    return r.failure.error.type;
  };

  test('the reason to end is found wherever it is put, in capitals or not', async () => {
    const ends: [status: number, body: unknown][] = [
      [429, asGateway({ message: SPENT })],
      [429, asGateway({ description: SPENT })],
      [429, asGateway({ error: [null, { message: SPENT }] })],
      [429, asGateway({ error: { message: `${SPENT.toUpperCase()} for company:all` } })],
      [400, asGateway({ internalCode: 2044, message: 'said in other words' })],
      [400, asGateway({ error: { message: KEYLESS.toUpperCase() } })],
      [400, asProvider({ message: LIMIT.toUpperCase() })],
      [400, asProvider({ message: CREDIT.toUpperCase() })],
      [429, asProvider({ message: 'said in other words', details: TIER })],
    ];
    for (const [status, body] of ends) {
      same(await told(status, body), 'AGENT_UNAVAILABLE', `error.type after ${status} ${JSON.stringify(body)}`);
    }
  });

  test('and only there: details with another code or none, or the same words under another status, end nothing', async () => {
    const passes: [status: number, body: unknown, type: string][] = [
      [429, asProvider({ message: 'Slow down.', details: {} }), 'RATE_LIMITED'],
      [429, asProvider({ message: 'Slow down.', details: { error_code: 'another' } }), 'RATE_LIMITED'],
      [429, asProvider({ message: 'Slow down.', details: null }), 'RATE_LIMITED'],
      [400, asProvider({ message: 'Not this way.', details: {} }), 'API_ERROR'],
      [500, asGateway({ message: SPENT }), 'API_ERROR'],
      [500, asGateway({ internalCode: 2044, message: KEYLESS }), 'API_ERROR'],
      [500, asGateway({ internalCode: 2040 }), 'API_ERROR'],
      [500, asProvider({ message: LIMIT, details: TIER }), 'API_ERROR'],
      [500, asProvider({ message: CREDIT }), 'API_ERROR'],
    ];
    for (const [status, body, type] of passes) {
      same(await told(status, body), type, `error.type after ${status} ${JSON.stringify(body)}`);
    }
  });
});

describe("2. The session's own counter — eight chat requests in sixty seconds", () => {
  test('wrangler.jsonc declares one counter, eight requests in sixty seconds, under the name the worker reads', () => {
    const declared = JSON.parse(env.TEST_WRANGLER_RATELIMITS) as {
      name: string;
      namespace_id: string;
      simple: { limit: number; period: number };
    }[];
    same(declared.length, 1, 'counters');
    const [declaredCounter] = declared;
    same(declaredCounter.name, 'SESSION_RATE_LIMITER', 'name');
    same(declaredCounter.simple.limit, 8, 'limit');
    same(declaredCounter.simple.period, 60, 'period');
    // The counter's own number in the account. Another worker's number would
    // have the two of them count together.
    same(declaredCounter.namespace_id, '1001', 'namespace_id');
  });

  test('the ninth request of a session inside a minute is refused, and nothing of it is read, asked or written', async () => {
    await aFreshMinute();
    const token = ownToken();
    for (let n = 1; n <= 8; n += 1) {
      const r = await asking(token, COUNTED);
      expect(answered(r), `request ${n}: status ${r.status} ${r.text.slice(0, 120)}`);
    }
    const before = await sofar();
    const ninth = await asking(token, COUNTED);
    refused(ninth, 429, 'RATE_LIMITED');
    same(message(ninth), TR.tooManyMessages, 'error.message');
    turkish(message(ninth));
    same(await sofar(), before, 'context reads, model requests and blocks');
  }, FILLING);

  test('a request is counted before its body is read, and every session has a count of its own', async () => {
    await aFreshMinute();
    const token = ownToken();
    for (let n = 1; n <= 8; n += 1) {
      refused(await asking(token, COUNTED, '{'), 400, 'VALIDATION_ERROR');
    }
    refused(await asking(token, COUNTED, '{'), 429, 'RATE_LIMITED');
    const another = await asking(ownToken(), COUNTED);
    expect(answered(another), `another session: status ${another.status} ${another.text.slice(0, 120)}`);
  }, FILLING);

  test("the counter is asked once a request, with the token's SHA-256 and never the token", async () => {
    const { keys, bindings } = counter(true);
    const token = ownToken();
    const r = await asking(token, bindings);
    expect(answered(r), `status ${r.status} ${r.text.slice(0, 120)}`);
    same(keys.join(), createHash('sha256').update(token).digest('hex'), 'the keys asked about');
    expect(!keys.includes(token), 'the token itself was handed to the counter');
  });

  test('a session has one token and one count: written any other way it is refused, and not counted', async () => {
    const { keys, bindings } = counter(true);
    const token = ownToken();
    const signature = Buffer.from(token.split('.')[1], 'base64url').toString('hex');
    for (const other of otherSpellings(token)) {
      const bytes = Buffer.from(atob(other.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), 'latin1');
      same(bytes.toString('hex'), signature, `the signature read out of ${other.slice(-6)}`);
      refused(await asking(other, bindings), 401, 'SESSION_INVALID');
    }
    same(keys.length, 0, 'the counter was asked');
    expect(answered(await asking(token, bindings)), 'the token as the worker wrote it was refused');
    same(keys.length, 1, 'the counter was asked');
  });

  test('a request without a valid session is answered 401 and not counted', async () => {
    const { keys, bindings } = counter(true);
    refused(await call(CHAT, { body: hello, bindings }), 401, 'SESSION_INVALID');
    const lapsed = mintToken({ exp: Math.floor(Date.now() / 1000) - 1 });
    refused(await call(CHAT, { token: lapsed, body: hello, bindings }), 401, 'SESSION_INVALID');
    same(keys.length, 0, 'the counter was asked');
  });

  test('a refusal is a 429 in the envelope, in the language of the query string, with no retry time', async () => {
    const { keys, bindings } = counter(false);
    const before = await sofar();
    const r = await call(`${CHAT}?locale=en`, { token: ownToken(), body: hello, origin: ALLOWED_ORIGIN, bindings });
    refused(r, 429, 'RATE_LIMITED');
    same(message(r), EN.tooManyMessages, 'error.message');
    english(message(r));
    same(allowOrigin(r), ALLOWED_ORIGIN, 'Allow-Origin');
    same(header(r, 'retry-after'), '', 'Retry-After');
    same(keys.length, 1, 'the counter was asked');
    same(await sofar(), before, 'context reads, model requests and blocks');
  });

  test('only the chat endpoint is counted: a session the counter refuses is still given a conversation key', async () => {
    const { keys, bindings } = counter(false);
    const r = await call(CONVERSATION, { token: ownToken(), bindings });
    same(r.status, 200, 'status');
    same(keys.length, 0, 'the counter was asked');
  });
});
