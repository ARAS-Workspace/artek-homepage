// SPDX-License-Identifier: AGPL-3.0-or-later
/*
 * Copyright (C) 2026 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of emrearas.com.
 *
 * emrearas.com is free software: you can redistribute it and/or modify it
 * under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at your
 * option) any later version. See <https://www.gnu.org/licenses/>.
 */

/**
 * An answer the model did not finish.
 *
 * The model can stop before its answer is whole: it runs into
 * `claude.maxTokens`, it declines to go on, or it stops for a reason this
 * worker does not expect. Such a turn ends in an `incomplete` event in place
 * of `done`, naming why and carrying a sentence for the visitor, and it is not
 * recorded: the chain stays at the last turn that was answered. This file
 * holds that, and the conversation after it: a history that carries the cut
 * answer is not one the worker produced, and one that leaves it out goes on.
 *
 * It runs the way every suite here does (see harness.mts).
 *
 * Usage:
 *   npm test -- test/answer-incomplete.mts
 */

import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, test } from 'vitest';

import {
  ANSWERED,
  DATABASE,
  WITH_GATEWAY,
  answerParts,
  ask,
  assistant,
  countBlocks,
  english,
  expect,
  same,
  seen,
  turkish,
  turn,
  upstream,
  user,
} from './harness.mts';
import type { Message, Turn } from './harness.mts';

// The sentences the visitor is given, written out again from src/translations.ts.
const CUT_SHORT = {
  tr:
    'Cevap uzunluk sınırında kesildi ve konuşmaya eklenmedi. ' +
    'Sorunuzu daraltarak yeniden sorabilirsiniz.',
  en:
    'The answer was cut off at its length limit and was not added to the conversation. ' +
    'You can ask again more narrowly.',
};
const NOT_COMPLETED = {
  tr: 'Bu cevap tamamlanamadı ve konuşmaya eklenmedi. Sorunuzu farklı biçimde sorabilirsiniz.',
  en:
    'This answer could not be completed and was not added to the conversation. ' +
    'You can ask your question another way.',
};

/** One turn with a gateway to answer it. */
const answering = (messages: Message[], locale?: string) =>
  turn(messages, { locale, bindings: WITH_GATEWAY });

/** A turn the model stopped short of: what streamed, then `incomplete`, and nothing after it. */
const STOPPED = /^(delta,)+incomplete$/;

const stoppedWith = (r: Turn, reason: string, sentence: string) => {
  same(r.status, 200, 'status');
  same(r.stopped?.reason, reason, 'incomplete.reason');
  same(r.stopped?.message, sentence, 'incomplete.message');
  expect(r.done === undefined, `a stopped turn ended in done: ${seen(r)}`);
  expect(r.failure === undefined, `a stopped turn ended in an error: ${seen(r)}`);
};

beforeAll(async () => {
  await applyD1Migrations(DATABASE, env.TEST_MIGRATIONS);
});

// A call to an address the harness does not answer was refused where it was
// made. Here it also fails the run, whatever the tests made of it.
afterAll(() => {
  expect(upstream.strays.length === 0, `the worker called out: ${upstream.strays.join(', ')}`);
});

describe('1. An answer cut at its length — what streamed, then `incomplete`', () => {
  test('the stream carries the answer so far, then `incomplete` with the reason `length`', async () => {
    const question = ask('[length] uzun bir soru');
    const r = await answering([user(question)]);
    expect(STOPPED.test(r.names), seen(r));
    same(r.answer, answerParts(question).join(''), 'the text that streamed');
    stoppedWith(r, 'length', CUT_SHORT.tr);
    turkish(r.stopped.message);
  });

  test('the sentence is in the language of the conversation', async () => {
    const r = await answering([user(ask('[length] a long question'))], 'en');
    expect(STOPPED.test(r.names), seen(r));
    stoppedWith(r, 'length', CUT_SHORT.en);
    english(r.stopped.message);
  });

  test('a turn that reached its length before any text is `incomplete`, not empty', async () => {
    const r = await answering([user(ask('[spent] soru'))]);
    same(r.names, 'incomplete', 'events');
    stoppedWith(r, 'length', CUT_SHORT.tr);
  });

  test('a cut answer is not recorded', async () => {
    const before = await countBlocks();
    const r = await answering([user(ask('[length] soru'))]);
    expect(STOPPED.test(r.names), seen(r));
    same(await countBlocks(), before, 'blocks on record');
  });
});

describe('2. A declined answer, or one stopped for another reason — the same, with its own reason', () => {
  test('a refusal ends in `incomplete` with the reason `refusal`, and is not recorded', async () => {
    const before = await countBlocks();
    const r = await answering([user(ask('[refusal] soru'))]);
    expect(STOPPED.test(r.names), seen(r));
    stoppedWith(r, 'refusal', NOT_COMPLETED.tr);
    turkish(r.stopped.message);
    same(await countBlocks(), before, 'blocks on record');
  });

  test('the refusal is told in English to an English conversation', async () => {
    const r = await answering([user(ask('[refusal] a question'))], 'en');
    stoppedWith(r, 'refusal', NOT_COMPLETED.en);
    english(r.stopped.message);
  });

  test('a stop this worker does not expect ends the same way, with the reason `other`', async () => {
    const before = await countBlocks();
    const r = await answering([user(ask('[paused] soru'))]);
    expect(STOPPED.test(r.names), seen(r));
    stoppedWith(r, 'other', NOT_COMPLETED.tr);
    same(await countBlocks(), before, 'blocks on record');
  });

  test('an answer that ended on its own is still recorded and ends in `done`', async () => {
    const before = await countBlocks();
    const r = await answering([user(ask('soru'))]);
    expect(ANSWERED.test(r.names), seen(r));
    expect(r.stopped === undefined, `an answered turn carried incomplete: ${seen(r)}`);
    same(await countBlocks(), before + 1, 'blocks on record');
  });
});

describe('3. The conversation after it — it goes on from the last turn on record', () => {
  test('a history that carries the cut answer is refused, and the model is not asked', async () => {
    const first = user(ask('ilk soru'));
    const answered = await answering([first]);
    expect(ANSWERED.test(answered.names), seen(answered));

    const second = user(ask('[length] ikinci soru'));
    const cut = await answering([first, assistant(answered.answer), second]);
    expect(STOPPED.test(cut.names), seen(cut));

    const asked = upstream.modelRequests.length;
    const third = user(ask('üçüncü soru'));
    const r = await answering([first, assistant(answered.answer), second, assistant(cut.answer), third]);
    same(r.status, 409, 'status');
    same(r.json?.error.type, 'INTEGRITY_VIOLATION', 'error.type');
    same(upstream.modelRequests.length, asked, 'calls to the model');
  });

  test('a history that leaves the cut turn out goes on from the last answered turn', async () => {
    const first = user(ask('ilk soru'));
    const answered = await answering([first]);
    expect(ANSWERED.test(answered.names), seen(answered));

    const cut = await answering([first, assistant(answered.answer), user(ask('[refusal] ikinci soru'))]);
    expect(STOPPED.test(cut.names), seen(cut));

    const before = await countBlocks();
    const r = await answering([first, assistant(answered.answer), user(ask('üçüncü soru'))]);
    expect(ANSWERED.test(r.names), seen(r));
    same(await countBlocks(), before + 1, 'blocks on record');
  });
});
