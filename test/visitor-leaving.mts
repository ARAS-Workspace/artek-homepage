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
 * A visitor who leaves.
 *
 * A turn is a stream, and the visitor can walk away from it: the tab closes,
 * the connection drops, they press stop. The worker hears that as its
 * response stream being cancelled. What it owes then is to end its own call
 * to the model and to write nothing: an unanswered turn does not enter the
 * chain. This file is that one behaviour.
 *
 * It runs the way every suite here does (see harness.mts). The model is the
 * harness's fake, asked to stall: it says one piece and then nothing. That is
 * the moment the worker has to hear the visitor go on its own, because a
 * model that went on talking would hand it the news with the next piece it
 * tried to pass on.
 *
 * Usage:
 *   npm test -- test/visitor-leaving.mts
 */

import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, test } from 'vitest';

import {
  CHAT,
  DATABASE,
  WITH_GATEWAY,
  ask,
  chatBody,
  countBlocks,
  expect,
  mintToken,
  same,
  send,
  sleep,
  upstream,
  user,
} from './harness.mts';

beforeAll(async () => {
  await applyD1Migrations(DATABASE, env.TEST_MIGRATIONS);
});

// A call to an address the harness does not answer was refused where it was
// made. Here it also fails the run, whatever the tests made of it.
afterAll(() => {
  expect(upstream.strays.length === 0, `the worker called out: ${upstream.strays.join(', ')}`);
});

describe('1. Mid-answer — the call to the model ends with the visitor', () => {
  test('a visitor who leaves mid-answer ends the call to the model, and no block is written', async () => {
    const before = {
      blocks: await countBlocks(),
      givenUp: upstream.givenUp,
      asked: upstream.modelRequests.length,
    };
    const body = chatBody([user(ask('[stall] uzun bir soru'))]);
    try {
      const left = await send(CHAT, { token: mintToken(), body, bindings: WITH_GATEWAY }, async (res) => {
        const reader = (res.body as ReadableStream<Uint8Array>).getReader();
        const decoder = new TextDecoder();
        let arrived = '';
        while (!arrived.includes('event: delta')) {
          const { value, done } = await reader.read();
          if (done) break;
          arrived += decoder.decode(value, { stream: true });
        }
        const endedEarly = upstream.givenUp - before.givenUp;
        await reader.cancel();
        // The worker is given two seconds to end the call it has open.
        const deadline = performance.now() + 2000;
        while (upstream.givenUp === before.givenUp && performance.now() < deadline) await sleep(10);
        return { status: res.status, arrived, endedEarly };
      });
      same(left.status, 200, 'status');
      const sawDelta = left.arrived.includes('event: delta');
      expect(sawDelta, `the visitor left before a delta arrived: ${left.arrived}`);
      same(left.endedEarly, 0, 'model calls ended before the visitor left');
      same(upstream.givenUp - before.givenUp, 1, 'model calls ended once the visitor left');
      same(upstream.modelRequests.length - before.asked, 1, 'model requests');
      same(await countBlocks(), before.blocks, 'blocks written');
    } finally {
      upstream.hangUp?.();
      upstream.hangUp = null;
    }
  });
});
