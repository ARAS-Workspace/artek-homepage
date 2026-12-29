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
 * The record's ninety days, the log's first token, and what the log leaves out.
 *
 * A turn is kept in the record (conversation_logs) for ninety days from when
 * it was written. Once a day, on the cron wrangler.jsonc gives Cloudflare, the
 * worker deletes the turns older than that. Each turn goes by its own age, so
 * a conversation loses its oldest turns first: it goes on from its last turn
 * on record, and once that one has gone as well its history is refused as one
 * the worker cannot vouch for. The deletion can be turned off
 * (CONFIG.records.isEnabled), and then a run deletes nothing and says so.
 *
 * The log of an answered turn, and of an answer that did not finish, carries
 * the time from the call to the model to the first piece of the answer
 * (first_token_ms): the wait a visitor sees before anything appears. It is
 * logged, and the record is not changed for it.
 *
 * What a visitor wrote, what was answered, where they came from and the keys
 * they hold are not in the log, whatever becomes of the turn: the privacy
 * notice of the site says so.
 *
 * It runs the way every suite here does (see harness.mts).
 *
 * Usage:
 *   npm test -- test/record-and-log.mts
 */

import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, test, vi } from 'vitest';

import { CONFIG } from '../src/config';
import type { Env } from '../src/types';
import {
  ANSWERED,
  CHALLENGE,
  CHAT,
  CONVERSATION,
  CONVERSATION_KEY,
  DATABASE,
  DENIED,
  SITE_HOSTNAME,
  SLOW_MS,
  WITH_GATEWAY,
  answeringWith,
  ask,
  assistant,
  call,
  chatBody,
  expect,
  mintToken,
  openSession,
  mintConversationKey,
  readBlocks,
  refused,
  same,
  scheduled,
  seen,
  send,
  sleep,
  turn,
  upstream,
  user,
} from './harness.mts';
import type { Message } from './harness.mts';

const DAY = 24 * 60 * 60 * 1000;
const RUN = CONFIG.records.retentionCron;

type Logged = Record<string, unknown>;

/** What the worker logged while `run` ran, each line read back as the JSON it was written as. */
async function logged<T>(run: () => Promise<T>): Promise<{ result: T; events: Logged[] }> {
  const lines: unknown[] = [];
  const keep = (...line: unknown[]) => {
    lines.push(line.length > 1 ? line.join(' ') : line[0]);
  };
  const spies = (['log', 'warn', 'error', 'info', 'debug'] as const).map((level) => vi.spyOn(console, level));
  for (const spy of spies) spy.mockImplementation(keep);
  try {
    const result = await run();
    const events = lines.map((line): Logged => {
      try {
        return JSON.parse(String(line)) as Logged;
      } catch {
        return { line };
      }
    });
    return { result, events };
  } finally {
    for (const spy of spies) spy.mockRestore();
  }
}

const answering = (messages: Message[]) => turn(messages, { bindings: WITH_GATEWAY });

/** The id of the row that answered `question`. */
async function rowOf(question: string): Promise<number> {
  const rows = (await readBlocks()).filter((block) => block.user_message === question);
  same(rows.length, 1, `rows for ${question}`);
  return rows[0].id;
}

async function writtenAt(id: number, at: number): Promise<void> {
  await DATABASE.prepare('UPDATE conversation_logs SET created_at = ? WHERE id = ?').bind(at, id).run();
}

async function onRecord(id: number): Promise<boolean> {
  return (await DATABASE.prepare('SELECT id FROM conversation_logs WHERE id = ?').bind(id).first()) !== null;
}

/** A first turn, answered and on record: its question, its answer and its row. */
async function opening(text: string): Promise<{ question: string; answer: string; id: number }> {
  const question = ask(text);
  const r = await answering([user(question)]);
  expect(ANSWERED.test(r.names), seen(r));
  return { question, answer: r.answer, id: await rowOf(question) };
}

beforeAll(async () => {
  await applyD1Migrations(DATABASE, env.TEST_MIGRATIONS);
});

// A call to an address the harness does not answer was refused where it was
// made. Here it also fails the run, whatever the tests made of it.
afterAll(() => {
  expect(upstream.strays.length === 0, `the worker called out: ${upstream.strays.join(', ')}`);
});

describe("1. The record's ninety days — deleted once a day, each turn by its own age", () => {
  test('wrangler.jsonc gives Cloudflare one cron, the daily run at 03:00 UTC, a turn is kept ninety days, and the deletion is on', () => {
    same(env.TEST_WRANGLER_CRONS, JSON.stringify([RUN]), 'wrangler.jsonc triggers.crons');
    same(RUN, '0 3 * * *', 'CONFIG.records.retentionCron');
    same(CONFIG.records.keepDays, 90, 'CONFIG.records.keepDays');
    same(CONFIG.records.isEnabled, true, 'CONFIG.records.isEnabled');
  });

  test('the run deletes the turns older than ninety days and keeps the one written ninety days before it', async () => {
    // The run is put ten days after now, so that it is timed by when it was
    // scheduled and not by the clock.
    const now = Date.now() + 10 * DAY;
    const cutoff = now - 90 * DAY;
    const expired = await opening('Süresi dolan');
    const boundary = await opening('Sınırdaki');
    const recent = await opening('Yeni');
    await writtenAt(expired.id, cutoff - 1);
    await writtenAt(boundary.id, cutoff);
    await writtenAt(recent.id, now - DAY);

    const { events } = await logged(() => scheduled(RUN, now));
    same(await onRecord(expired.id), false, 'the turn written before the cutoff is on record');
    same(await onRecord(boundary.id), true, 'the turn written at the cutoff is on record');
    same(await onRecord(recent.id), true, 'the recent turn is on record');
    const run = events.find((event) => event.event === 'records_expired');
    same(run?.deleted, 1, 'deleted, as logged');
    same(run?.before, new Date(cutoff).toISOString(), 'before, as logged');
  });

  test('a conversation goes on from its last turn on record after its first turn is deleted', async () => {
    const first = await opening('İlk tur');
    const second = ask('İkinci tur');
    const history = [user(first.question), assistant(first.answer), user(second)];
    const r = await answering(history);
    expect(ANSWERED.test(r.names), seen(r));
    await writtenAt(first.id, Date.now() - 91 * DAY);

    await scheduled(RUN, Date.now());
    same(await onRecord(first.id), false, 'the first turn is on record');
    const third = await answering([...history, assistant(r.answer), user(ask('Üçüncü tur'))]);
    expect(ANSWERED.test(third.names), seen(third));
  });

  test('a conversation whose last turn is deleted is not continued: its history is refused', async () => {
    const only = await opening('Eski konuşma');
    await writtenAt(only.id, Date.now() - 91 * DAY);

    await scheduled(RUN, Date.now());
    const r = await answering([user(only.question), assistant(only.answer), user(ask('Devam'))]);
    refused(r, 409, 'INTEGRITY_VIOLATION');
  });

  test('a run on a cron the worker does not know deletes nothing, and says so', async () => {
    const old = await opening('Başka bir cron');
    await writtenAt(old.id, Date.now() - 91 * DAY);

    const { events } = await logged(() => scheduled('*/5 * * * *', Date.now()));
    same(await onRecord(old.id), true, 'the old turn is on record');
    const said = events.find((event) => event.event === 'scheduled_unknown_cron');
    same(said?.cron, '*/5 * * * *', 'the cron, as logged');

    await scheduled(RUN, Date.now());
    same(await onRecord(old.id), false, 'the old turn is on record after the daily run');
  });

  test('with the deletion turned off, the daily run deletes nothing and says so', async () => {
    const old = await opening('Kapalı silme');
    await writtenAt(old.id, Date.now() - 91 * DAY);
    // The switch is read where the worker reads it, so the suite turns it off
    // for this run alone and back on whatever the run does.
    const records = CONFIG.records as { isEnabled: boolean };
    records.isEnabled = false;
    let events: Logged[] = [];
    try {
      ({ events } = await logged(() => scheduled(RUN, Date.now())));
    } finally {
      records.isEnabled = true;
    }
    same(await onRecord(old.id), true, 'the old turn is on record');
    expect(events.some((event) => event.event === 'records_retention_disabled'), 'the run did not say it is off');
    expect(!events.some((event) => event.event === 'records_expired'), 'the run deleted while turned off');

    await scheduled(RUN, Date.now());
    same(await onRecord(old.id), false, 'the old turn is on record once the deletion is on again');
  });

  test('a deletion that fails is logged, and the run fails with it', async () => {
    const lost = {
      prepare: () => {
        throw new Error('the suite took the record away');
      },
    } as unknown as D1Database;
    const without: Env = { ...WITH_GATEWAY, AI_LOGS_DB: lost };
    let thrown: unknown = null;
    const { events } = await logged(async () => {
      try {
        await scheduled(RUN, Date.now(), without);
      } catch (error) {
        thrown = error;
      }
    });
    expect(thrown instanceof Error, 'the run did not fail');
    const failed = events.find((event) => event.event === 'records_expiry_failed');
    same(failed?.message, 'the suite took the record away', 'the failure, as logged');
  });
});

describe("2. The log's first token — the wait before the answer's first piece", () => {
  test('the log of an answered turn carries the time to the first piece, not to the last', async () => {
    // `[slow]`: the fake gateway pauses for SLOW_MS after the first piece.
    const question = ask('[slow] İlk parça');
    const { result: r, events } = await logged(() => answering([user(question)]));
    expect(ANSWERED.test(r.names), seen(r));
    const completed = events.find((event) => event.event === 'chat_completed');
    const first = completed?.first_token_ms;
    expect(typeof first === 'number' && first >= 0, `first_token_ms ${String(first)}`);
    const [block] = (await readBlocks()).filter((row) => row.user_message === question);
    expect(
      (first as number) < SLOW_MS && block.latency_ms >= SLOW_MS,
      `first_token_ms ${String(first)}, latency_ms ${block.latency_ms}`,
    );
  });

  test('the log of an answer that did not finish carries it too', async () => {
    const { result: r, events } = await logged(() => answering([user(ask('[length] Uzun'))]));
    same(r.names.split(',').at(-1), 'incomplete', 'the last event');
    const incomplete = events.find((event) => event.event === 'chat_incomplete');
    const first = incomplete?.first_token_ms;
    expect(typeof first === 'number' && first >= 0, `first_token_ms ${String(first)}`);
  });
});

describe('3. What the log leaves out — the conversation, the address and the keys', () => {
  const ADDRESS = '203.0.113.77';
  const headers = { 'CF-Connecting-IP': ADDRESS };
  const SECRET = 'gizli-soru-metni';

  /** Everything logged while `run` ran, as one text, held against what must not be in it. */
  async function heldBack(what: string, run: () => Promise<unknown>, ...more: string[]): Promise<Logged[]> {
    const { events } = await logged(run);
    const text = JSON.stringify(events);
    for (const kept of [SECRET, 'ikinci satır', ADDRESS, CONVERSATION_KEY, ...more]) {
      expect(!text.includes(kept), `${what}: the log holds ${JSON.stringify(kept)} in ${text.slice(0, 400)}`);
    }
    return events;
  }

  test('a session, a conversation key and an answered turn leave none of it', async () => {
    const token = mintToken();
    const solved = { success: true, hostname: SITE_HOSTNAME };
    const opened = await heldBack('a session', () => openSession(solved, { headers }));
    const key = await heldBack('a key', () => call(CONVERSATION, { token, headers }), token);
    const body = chatBody([user(ask(SECRET))]);
    const spoken = await heldBack('a turn', () => call(CHAT, { token, body, headers, bindings: WITH_GATEWAY }), token);
    same([...opened, ...key, ...spoken].map((event) => event.event).join(), 'session_issued,conversation_issued,chat_completed', 'events');
  });

  test('a turn that is refused, cut short or broken off leaves none of it either', async () => {
    const expected: Record<string, string> = {
      quoted: 'chat_failed',
      denied: 'chat_failed',
      unanswered: 'chat_failed',
      midway: 'chat_failed',
      500: 'chat_failed',
      cut: 'chat_failed',
      rate: 'upstream_refused',
      spend: 'upstream_refused',
      cap: 'upstream_refused',
      blocked: 'upstream_refused',
      401: 'upstream_refused',
      403: 'upstream_refused',
      429: 'upstream_refused',
      billing: 'upstream_refused',
      tier: 'upstream_refused',
      limit: 'upstream_refused',
      workspace: 'upstream_refused',
      credit: 'upstream_refused',
      misnamed: 'upstream_refused',
      keyless: 'upstream_refused',
      length: 'chat_incomplete',
      refusal: 'chat_incomplete',
      empty: 'chat_empty_response',
    };
    for (const [directive, event] of Object.entries(expected)) {
      const question = ask(`[${directive}] ${SECRET}`);
      const events = await heldBack(directive, () => turn([user(question)], { bindings: WITH_GATEWAY, headers }));
      same(events.map((one) => one.event).join(), event, `events after ${directive}`);
    }
  });

  test('an answer that is no JSON leaves none of itself: the SDK makes the whole of it the text of the error', async () => {
    const answers: [status: number, body: string, event: string][] = [
      [500, `upstream error while handling: ${SECRET}`, 'chat_failed'],
      [500, `{"type":"error","error":{"message":"${SECRET}`, 'chat_failed'],
      [502, `<html><body>Bad gateway: ${SECRET}</body></html>`, 'chat_failed'],
      [429, `too many: ${SECRET}`, 'upstream_refused'],
    ];
    for (const [status, body, event] of answers) {
      const events = await heldBack(body, () => answeringWith({ status, body }, () => answering([user(ask('soru'))])));
      same(events.map((one) => one.event).join(), event, `events after ${body}`);
      same(events[0].status, status, `status after ${body}`);
    }
  });

  test('a piece of an answer that cannot be read is not quoted in the line the worker writes', async () => {
    // The SDK writes such a piece to the console itself, whatever logger it is
    // given. That is its line and not the worker's.
    // The parser quotes the ten characters on either side of what it stopped at.
    const { events } = await logged(() => answering([user('[garbled] sonsöz')]));
    const [own] = events.filter((one) => one.event === 'chat_failed');
    expect(own !== undefined && !JSON.stringify(own).includes('sonsöz'), `the line is ${JSON.stringify(own)}`);
  });

  test('a refused session, history or pace leaves none of it', async () => {
    const token = mintToken();
    const limited: Env = { ...WITH_GATEWAY, SESSION_RATE_LIMITER: { limit: async () => ({ success: false }) } };
    const forged = chatBody([user(SECRET), assistant(SECRET), user(SECRET)]);
    const ways: Record<string, () => Promise<unknown>> = {
      'turnstile_rejected,session_turnstile_rejected': () => openSession({ success: false, 'error-codes': ['invalid-input-response'] }, { headers }),
      session_rate_limited: () => call(CHAT, { token, body: forged, headers, bindings: limited }),
      integrity_violation: () => call(CHAT, { token, body: forged, headers, bindings: WITH_GATEWAY }),
    };
    for (const [event, way] of Object.entries(ways)) {
      const events = await heldBack(event, way, token);
      same(events.map((one) => one.event).join(), event, 'events');
    }
  });

  test('a visitor who leaves takes what was said along, whenever the leaving is noticed', async () => {
    // `[stall]`: the call to the model is ended with the visitor. `[slow]`: that
    // end is held off here, so the answer is finished all the same and dropped
    // then, as it is for a visitor who leaves at its last piece.
    for (const directive of ['stall', 'slow']) {
      const body = chatBody([user(ask(`[${directive}] ${SECRET}`))]);
      const token = mintToken();
      let events: Logged[] = [];
      const held = directive === 'slow' ? vi.spyOn(AbortController.prototype, 'abort').mockImplementation(() => {}) : null;
      try {
        events = await heldBack(
          directive,
          () =>
            send(CHAT, { token, body, headers, bindings: WITH_GATEWAY }, async (res) => {
              const reader = (res.body as ReadableStream<Uint8Array>).getReader();
              const decoder = new TextDecoder();
              let arrived = '';
              while (!arrived.includes('event: delta')) {
                const { value, done } = await reader.read();
                if (done) break;
                arrived += decoder.decode(value, { stream: true });
              }
              expect(arrived.includes('event: delta'), `the visitor left before a piece arrived: ${arrived}`);
              await reader.cancel();
              await sleep(SLOW_MS * 2);
            }),
          token,
          'Yanıt',
        );
      } finally {
        held?.mockRestore();
        upstream.hangUp?.();
        upstream.hangUp = null;
      }
      same(events.map((one) => one.event).join(), 'chat_aborted', `events after ${directive}`);
      expect(Number(events[0].streamed) > 0, `streamed ${String(events[0].streamed)}`);
    }
  });

  test('a key the worker did not issue, and a text or a siteverify that does not answer, leave none of it', async () => {
    const token = mintToken();
    const foreign = mintConversationKey({}, 'a key of somebody else, long enough to sign with');
    const messages = [user(SECRET), assistant(SECRET), user(SECRET)];
    const ways: Record<string, [() => Promise<unknown>, ...string[]]> = {
      conversation_key_invalid: [
        () => call(CHAT, { token, body: JSON.stringify({ conversation: foreign, messages }), headers, bindings: WITH_GATEWAY }),
        foreign,
      ],
      'llms_fetch_retry,llms_context_unavailable': [
        async () => {
          upstream.contextMode = 'fail';
          try {
            await call(CHAT, { token, body: chatBody([user(ask(SECRET))]), headers, bindings: WITH_GATEWAY });
          } finally {
            upstream.contextMode = 'ok';
          }
        },
      ],
      'turnstile_siteverify_unreachable,session_turnstile_rejected': [() => openSession('unreachable', { headers }), CHALLENGE],
    };
    for (const [event, [way, ...more]] of Object.entries(ways)) {
      const events = await heldBack(event, way, token, ...more);
      same(events.map((one) => one.event).join(), event, 'events');
    }
  });

  test('a refusal is told by its reason, and only the gateway is quoted', async () => {
    const told = async (directive: string) =>
      (await logged(() => answering([user(ask(`[${directive}] soru`))]))).events[0];
    const reasons: Record<string, [reason: string, level: string]> = {
      401: ['credential', 'error'],
      403: ['credential', 'error'],
      429: ['rate', 'warn'],
      rate: ['rate', 'warn'],
      spend: ['gateway_budget', 'warn'],
      cap: ['gateway_budget', 'warn'],
      blocked: ['credential', 'error'],
      tier: ['provider_budget', 'error'],
      limit: ['provider_budget', 'error'],
      workspace: ['provider_budget', 'error'],
      billing: ['billing', 'error'],
      credit: ['billing', 'error'],
      misnamed: ['credential', 'error'],
      keyless: ['credential', 'error'],
    };
    for (const [directive, [reason, level]] of Object.entries(reasons)) {
      const line = await told(directive);
      same(line.reason, reason, `reason of ${directive}`);
      same(line.level, level, `level of ${directive}`);
    }
    const limited = await told('rate');
    same(limited.message, 'Rate limited', "the gateway's own sentence");
    same(limited.code, 2003, "the gateway's code");
    same((await told('cap')).message, 'Spending limit exceeded', "a policy's own sentence");
    same((await told('blocked')).message, 'Access denied by policy', "a policy's own sentence");
    const keyless = await told('keyless');
    same(keyless.message, 'Customer-provided provider credentials are required for this request', "the gateway's own sentence");
    same(keyless.code, 2044, "the gateway's code");
    same((await told('misnamed')).code, 2040, "the gateway's code");
    const unpaid = await told('billing');
    same(unpaid.status, 402, 'status');
    same(unpaid.type, 'billing_error', 'type');
    expect(/^msg_suite_/.test(String(unpaid.request_id)), `request_id ${String(unpaid.request_id)}`);
  });

  test('a secret Turnstile does not take is an error of its own: no visitor can open a session', async () => {
    for (const codes of [['invalid-input-secret'], ['missing-input-secret'], ['timeout-or-duplicate', 'invalid-input-secret']]) {
      const events = await heldBack(codes.join(), () => openSession({ success: false, 'error-codes': codes }, { headers }));
      same(events.map((one) => one.event).join(), 'turnstile_secret_refused,session_turnstile_rejected', 'events');
      same(events[0].level, 'error', 'level');
      same(JSON.stringify(events[0].errorCodes), JSON.stringify(codes), 'errorCodes');
    }
  });

  test('a failure is told by its status, its type and its request id, and a fault of the network by its text', async () => {
    const tell = async (directive: string) =>
      (await logged(() => answering([user(ask(`[${directive}] soru`))]))).events[0];
    const refusedByModel = await tell('quoted');
    same(refusedByModel.status, 400, 'status');
    same(refusedByModel.type, 'invalid_request_error', 'type');
    expect(/^msg_suite_/.test(String(refusedByModel.request_id)), `request_id ${String(refusedByModel.request_id)}`);
    same((await tell('midway')).type, 'overloaded_error', 'type of an error in the stream');
    same((await tell('denied')).code, DENIED, "the gateway's code");
    same((await tell('cut')).message, 'the suite cut the stream', 'message');
  });
});
