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
 * The model, its limits and its instructions.
 *
 * The worker asks Claude Sonnet 5.6 at effort medium for at most 8,192 tokens
 * and sends no thinking setting: the model thinks as it does, its thinking is
 * not shown and is not sent back. The instructions are the artek.tc AI
 * assistant's, the same all day, and today's date in Türkiye comes after the
 * conversation in a system message of its own. This file holds what the
 * gateway is sent: the model, the effort and the limit, the settings that are
 * left out, the instructions, and the date message, its place, its words and
 * the day it names on either side of midnight in Türkiye.
 *
 * It runs the way every suite here does (see harness.mts).
 *
 * Usage:
 *   npm test -- test/model-and-prompt.mts
 */

import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, test } from 'vitest';

import { dateMessage } from '../src/claude/date';
import {
  ANSWERED,
  DATABASE,
  WITH_GATEWAY,
  answerParts,
  ask,
  assistant,
  expect,
  same,
  seen,
  turn,
  upstream,
  user,
} from './harness.mts';
import type { Message, ModelRequest } from './harness.mts';

/** One turn with a gateway to answer it. */
const answering = (messages: Message[]) => turn(messages, { bindings: WITH_GATEWAY });

const sentLast = () => upstream.modelRequests.at(-1) as ModelRequest;

/** Today in Türkiye, as YYYY-MM-DD, worked out here apart from src/claude/date.ts. */
const todayInTurkiye = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });

const DATE_LINE = /^Today's date is (\d{1,2}) ([A-Z][a-z]+) (\d{4}) \((\d{4}-\d{2}-\d{2})\)\.$/;

beforeAll(async () => {
  await applyD1Migrations(DATABASE, env.TEST_MIGRATIONS);
});

// A call to an address the harness does not answer was refused where it was
// made. Here it also fails the run, whatever the tests made of it.
afterAll(() => {
  expect(upstream.strays.length === 0, `the worker called out: ${upstream.strays.join(', ')}`);
});

describe('1. The model and its limits', () => {
  test('the gateway is asked for Claude Sonnet 5.6 at effort medium, for at most 8,192 tokens', async () => {
    const r = await answering([user(ask('Model'))]);
    expect(ANSWERED.test(r.names), seen(r));
    const { body } = sentLast();
    same(body.model, 'claude-sonnet-5-6', 'model');
    same(JSON.stringify(body.output_config), '{"effort":"medium"}', 'output_config');
    same(body.max_tokens, 8192, 'max_tokens');
  });

  test('no thinking setting and no sampling setting goes with it', async () => {
    const r = await answering([user(ask('Ayarlar'))]);
    expect(ANSWERED.test(r.names), seen(r));
    const { body } = sentLast();
    same(body.thinking, undefined, 'thinking');
    same(body.temperature, undefined, 'temperature');
    same(body.top_p, undefined, 'top_p');
    same(body.top_k, undefined, 'top_k');
  });
});

describe("2. The instructions — the artek.tc AI assistant's, the same all day", () => {
  test('the first system block is the instructions of the artek.tc AI assistant', async () => {
    const r = await answering([user(ask('İstem'))]);
    expect(ANSWERED.test(r.names), seen(r));
    const [instructions] = sentLast().body.system;
    expect(instructions.text.startsWith('You are the AI assistant of **artek.tc**, the website of ARTEK İnovasyon'), 'the instructions are not the artek.tc assistant\'s');
    for (const rule of [
      "Keep each program's conditions with that program",
      'The title is the first `#` heading after the page\'s `path:` line.',
      'Use the site-relative path exactly as the `path:` line gives it.',
      'The path already names the language of the page (`/tr/…`, `/en/…`): add nothing to it and take nothing from it.',
      'Every paragraph that states facts from the site carries the link to the page they come from',
      'A visitor who describes their company to ask for a figure, a rule, a deadline or where something is in the guide is asking a general question.',
      'A system message at the end of the conversation gives today\'s date.',
    ]) {
      expect(instructions.text.includes(rule), `the instructions lack: ${rule}`);
    }
  });

  test('a page is cited by the address its text gives: every example stands under a language, and none takes the old parameter', async () => {
    const r = await answering([user(ask('Atıf'))]);
    expect(ANSWERED.test(r.names), seen(r));
    const [instructions] = sentLast().body.system;
    const examples = [...instructions.text.matchAll(/\]\(([^)]*)\)/g)].map(([, address]) => address);
    expect(examples.length > 0, 'the instructions show no citation');
    for (const address of examples) expect(/^\/(tr|en)(\/[^?]+)?$/.test(address), `the instructions cite ${address}`);
    expect(!instructions.text.includes('locale='), 'the instructions name the parameter the language once stood in');
  });

  test('the instructions carry no date, so the cached prefix does not change with the day', async () => {
    const r = await answering([user(ask('Önbellek'))]);
    expect(ANSWERED.test(r.names), seen(r));
    const [instructions] = sentLast().body.system;
    expect(!instructions.text.includes(todayInTurkiye()), 'the instructions hold today\'s date');
    expect(!instructions.text.includes("Today's date is"), 'the instructions hold the date message');
  });
});

describe("3. Today's date — after the conversation, in a system message of its own", () => {
  test("the last message the model is sent is today's date in Türkiye, after the visitor's question", async () => {
    const question = ask('Tarih');
    const r = await answering([user(question)]);
    expect(ANSWERED.test(r.names), seen(r));
    const { messages } = sentLast().body;
    same(messages.length, 2, 'messages');
    same(JSON.stringify(messages[0]), JSON.stringify(user(question)), 'the question');
    same(messages[1].role, 'system', 'the role of the last message');
    const words = DATE_LINE.exec(messages[1].content);
    expect(words !== null, `the date message reads: ${messages[1].content}`);
    same(words?.[4], todayInTurkiye(), 'the day it names');
  });

  test('the conversation before it is the one the client sent, and the next turn anchors without it', async () => {
    const first = ask('İlk');
    const opened = await answering([user(first)]);
    expect(ANSWERED.test(opened.names), seen(opened));
    const history = [user(first), assistant(answerParts(first).join('')), user(ask('Sonra'))];
    const r = await answering(history);
    expect(ANSWERED.test(r.names), seen(r));
    const { messages } = sentLast().body;
    same(JSON.stringify(messages.slice(0, -1)), JSON.stringify(history), 'the conversation');
    same(messages.at(-1)?.role, 'system', 'the role of the last message');
  });

  test('the day is the day in Türkiye, on either side of its midnight', () => {
    same(dateMessage(new Date('2026-12-24T20:59:00Z')), "Today's date is 24 December 2026 (2026-12-24).", 'one minute before');
    same(dateMessage(new Date('2026-12-24T21:00:00Z')), "Today's date is 25 December 2026 (2026-12-25).", 'at midnight');
    same(dateMessage(new Date('2027-01-04T09:00:00Z')), "Today's date is 4 January 2027 (2027-01-04).", 'a day of one digit');
  });
});
