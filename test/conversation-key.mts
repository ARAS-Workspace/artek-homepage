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
 * How a conversation key is issued.
 *
 * A conversation's integrity chain starts from a key only this worker gives
 * out: POST /api/v1/conversation, behind the session token. The client asks
 * for one before the first message of a conversation and keeps it beside the
 * conversation. This file holds the endpoint to that: who is given a key, the
 * key's format, and the secret and the purpose it is signed with. Then the
 * chat side: a message carries the key, a key the worker did not issue is
 * refused like a forged history, and the chain a conversation is recorded
 * under starts from its key.
 *
 * It runs the way every suite here does (see harness.mts).
 *
 * Usage:
 *   npm test -- test/conversation-key.mts
 */

import { createHash, createHmac } from 'node:crypto';

import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, test, vi } from 'vitest';

import {
  ALLOWED_ORIGIN,
  ANSWERED,
  CONVERSATION,
  CONVERSATION_SIGNING_KEY,
  DATABASE,
  SIGNING_KEY,
  WITH_GATEWAY,
  allowOrigin,
  ask,
  assistant,
  b64url,
  call,
  chat,
  chatBody,
  cidOf,
  english,
  expect,
  fields,
  header,
  message,
  mintConversationKey,
  mintToken,
  otherSpellings,
  readBlocks,
  refused,
  same,
  seen,
  turkish,
  turn,
  upstream,
  user,
} from './harness.mts';
import type { Called, Message } from './harness.mts';

/** What a conversation key carries (src/session/conversation.ts), read back out of it. */
interface Payload {
  cid: string;
  iat: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** The key the worker answered with. */
const keyOf = (r: Called): string => {
  const key = (JSON.parse(r.text) as { key?: unknown }).key;
  expect(typeof key === 'string', `no key in ${r.text}`);
  return key;
};

const partsOf = (key: string) => {
  const parts = key.split('.');
  same(parts.length, 2, 'parts');
  const [encoded, signature] = parts;
  return { encoded, signature, payload: JSON.parse(Buffer.from(encoded, 'base64url').toString()) as Payload };
};

const signedWith = (text: string, secret: string) =>
  b64url(createHmac('sha256', secret).update(text).digest());

/** A key asked for with a fresh, valid session, from the site. */
const issue = () => call(CONVERSATION, { token: mintToken(), origin: ALLOWED_ORIGIN });

/** One turn of a conversation under a key, with a gateway to answer it. */
const under = (key: string, messages: Message[]) =>
  turn(messages, { extra: { conversation: key }, bindings: WITH_GATEWAY });

// The chain's first link and the links after it, written out again from
// src/integrity/chain.ts.
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');
const normalize = (text: string) => text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').normalize('NFC');
const chainedFrom = (cid: string, messages: Message[]) =>
  messages.reduce(
    (link, m) => sha256(JSON.stringify({ previous: link, role: m.role, content: normalize(m.content) })),
    sha256(JSON.stringify({ conversation: cid })),
  );

beforeAll(async () => {
  await applyD1Migrations(DATABASE, env.TEST_MIGRATIONS);
});

// A call to an address the harness does not answer was refused where it was
// made. Here it also fails the run, whatever the tests made of it.
afterAll(() => {
  expect(upstream.strays.length === 0, `the worker called out: ${upstream.strays.join(', ')}`);
});

describe('1. Who is given a key — a session, and nothing less', () => {
  test('a request with no session is 401, in Turkish by default and in English when asked', async () => {
    const plain = await call(CONVERSATION);
    refused(plain, 401, 'SESSION_INVALID');
    turkish(message(plain));

    const asked = await call(`${CONVERSATION}?locale=en`);
    refused(asked, 401, 'SESSION_INVALID');
    english(message(asked));
  });

  test('a session that does not hold is 401: another signer, a lapsed one, a bare word', async () => {
    const now = Math.floor(Date.now() / 1000);
    const tokens = [
      mintToken({}, 'not-the-worker-key'),
      mintToken({ iat: now - 7200, exp: now - 3600 }),
      'Bearer',
    ];
    for (const token of tokens) {
      refused(await call(CONVERSATION, { token }), 401, 'SESSION_INVALID');
    }
  });

  test('a session is given a key, with the allowance for the site to read it', async () => {
    const r = await issue();
    same(r.status, 200, 'status');
    const contentType = header(r, 'content-type');
    expect(contentType.startsWith('application/json'), `Content-Type ${contentType}`);
    same(allowOrigin(r), ALLOWED_ORIGIN, 'Allow-Origin');
    keyOf(r);
  });

  test('the endpoint takes POST and is preflighted like the others', async () => {
    refused(await call(CONVERSATION, { method: 'GET', token: mintToken() }), 405, 'METHOD_NOT_ALLOWED');
    const preflight = await call(CONVERSATION, { method: 'OPTIONS', origin: ALLOWED_ORIGIN });
    same(preflight.status, 204, 'preflight status');
    same(allowOrigin(preflight), ALLOWED_ORIGIN, 'preflight Allow-Origin');
  });
});

describe('2. The key — its fields, its secret and its purpose', () => {
  test('a key carries a conversation id and the second it was issued, and no expiry', async () => {
    const issuedAt = Date.UTC(2031, 4, 17, 9, 30, 0);
    const clock = vi.spyOn(Date, 'now').mockReturnValue(issuedAt);
    let r: Called;
    try {
      r = await issue();
    } finally {
      clock.mockRestore();
    }
    const { payload } = partsOf(keyOf(r));
    same(Object.keys(payload).sort().join(), 'cid,iat', 'payload fields');
    expect(UUID.test(payload.cid), `cid ${payload.cid}`);
    same(payload.iat, issuedAt / 1000, 'iat');
  });

  test('a key is signed with CONVERSATION_SIGNING_KEY over its purpose and its payload', async () => {
    const { encoded, signature } = partsOf(keyOf(await issue()));
    same(signature, signedWith(`conversation.${encoded}`, CONVERSATION_SIGNING_KEY), 'signature');
  });

  test('a key is signed neither with the session secret nor without its purpose', async () => {
    const { encoded, signature } = partsOf(keyOf(await issue()));
    expect(CONVERSATION_SIGNING_KEY !== SIGNING_KEY, 'the run was given one secret for both');
    expect(signature !== signedWith(`conversation.${encoded}`, SIGNING_KEY), 'the session secret');
    expect(signature !== signedWith(encoded, CONVERSATION_SIGNING_KEY), 'signed without its purpose');
  });

  test('two keys issued in the same second are two conversations', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2031, 4, 17, 9, 30, 0));
    try {
      const first = partsOf(keyOf(await issue())).payload;
      const second = partsOf(keyOf(await issue())).payload;
      same(first.iat, second.iat, 'the second');
      expect(first.cid !== second.cid, `both keys name ${first.cid}`);
    } finally {
      clock.mockRestore();
    }
  });
});

describe('3. The chain starts from the key — a conversation is its key and its words', () => {
  test('a message with no key, or with a key that is not text, is 400 and names the field', async () => {
    for (const conversation of [undefined, 7, '']) {
      const r = await chat(chatBody([user(ask('Anahtarsız'))], { conversation }));
      refused(r, 400, 'VALIDATION_ERROR');
      same(fields(r), 'conversation', `fields for ${String(conversation)}`);
    }
  });

  test('a key the worker did not issue is refused like a forged history', async () => {
    const [payload, signature] = mintConversationKey().split('.');
    const others = {
      'signed with the session secret': mintConversationKey({}, SIGNING_KEY),
      'signed without its purpose': mintConversationKey({}, CONVERSATION_SIGNING_KEY, ''),
      'a session token': mintToken(),
      'a payload with no conversation id': mintConversationKey({ cid: undefined }),
      'a conversation id that is not a UUID': mintConversationKey({ cid: 'conversation-1' }),
      'another payload under a valid signature': `${b64url(
        JSON.stringify({ cid: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', iat: 1 }),
      )}.${signature}`,
      'a signature cut short': `${payload}.${signature.slice(0, 8)}`,
      'a signature written another way': otherSpellings(`${payload}.${signature}`)[0],
      'a word': 'anahtar',
    };
    const before = upstream.modelRequests.length;
    for (const [what, key] of Object.entries(others)) {
      const r = await under(key, [user(ask('Yabancı anahtar'))]);
      refused(r, 409, 'INTEGRITY_VIOLATION');
      turkish(message(r));
      same(upstream.modelRequests.length, before, `model requests after ${what}`);
    }
  });

  const opening = ask('Anahtarla açılan');
  const key = mintConversationKey({ iat: 1_600_000_000 });
  let answer = '';

  test('a conversation goes on under its key, past the session and the second it began in', async () => {
    const first = await under(key, [user(opening)]);
    expect(ANSWERED.test(first.names), seen(first));
    answer = first.answer;
    const next = await under(key, [user(opening), assistant(answer), user(ask('Anahtarla devam'))]);
    expect(ANSWERED.test(next.names), seen(next));
  });

  test('the hash on record starts from the key', async () => {
    const blocks = await readBlocks();
    const opened = blocks.find((b) => b.user_message === opening);
    expect(opened !== undefined, 'the opening turn is not on record');
    same(opened.context_hash, chainedFrom(cidOf(key), [user(opening), assistant(answer)]), 'context_hash');
  });

  test('the same words under another key are not that conversation, and the model is not asked', async () => {
    const before = upstream.modelRequests.length;
    const history = [user(opening), assistant(answer), user(ask('Başka anahtar'))];
    const r = await under(mintConversationKey(), history);
    refused(r, 409, 'INTEGRITY_VIOLATION');
    same(upstream.modelRequests.length, before, 'model requests');
  });

  test('two conversations in the same words are two chains, and both are on record', async () => {
    const words = 'Aynı sözlerle iki sohbet';
    const keys = [mintConversationKey(), mintConversationKey()];
    for (const each of keys) {
      const r = await under(each, [user(words)]);
      expect(ANSWERED.test(r.names), seen(r));
    }
    const recorded = (await readBlocks()).filter((b) => b.user_message === words);
    same(recorded.length, 2, 'blocks');
    expect(recorded[0].context_hash !== recorded[1].context_hash, 'one context_hash for both');
    expect(recorded[0].chain_id !== recorded[1].chain_id, 'one chain for both');
  });
});
