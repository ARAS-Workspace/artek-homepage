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
 * The record's ninety days, and the log's first token.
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
  DATABASE,
  SLOW_MS,
  WITH_GATEWAY,
  ask,
  assistant,
  expect,
  readBlocks,
  refused,
  same,
  scheduled,
  seen,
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
  const keep = (line?: unknown) => {
    lines.push(line);
  };
  const spies = [vi.spyOn(console, 'log'), vi.spyOn(console, 'warn'), vi.spyOn(console, 'error')];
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
