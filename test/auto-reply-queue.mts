// SPDX-License-Identifier: AGPL-3.0-or-later
/*
 * Copyright (C) 2025-2026 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of artek.tc.
 *
 * artek.tc is free software: you can redistribute it and/or modify it
 * under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at your
 * option) any later version. See <https://www.gnu.org/licenses/>.
 */

/**
 * The auto-reply between the answer to a form and the visitor's inbox.
 *
 * A form is answered once the team has it. The auto-reply waits in a queue and
 * is sent from there, tried again when Resend cannot take it, and given up
 * after the last try. This file holds what goes into the queue, what the
 * visitor waits for, what becomes of a message at each try, and the settings
 * of the queue itself. Which answers of Resend are worth another try is in
 * resend-answers.mts.
 *
 * Usage:
 *   npm test -- test/auto-reply-queue.mts
 */

import { env } from 'cloudflare:workers';
import { describe, test, vi } from 'vitest';

import { CONFIG } from '../src/config';

import { FORM, LANGUAGES, QUEUE, REPLY, WAITS, during, events, expect, handOver, same, submit, tryReply } from './harness.mts';
import type { Fate } from './harness.mts';

const BUSY = { status: 503, body: { statusCode: 503, name: 'service_unavailable', message: 'x' } };

describe('1. Into the queue', () => {
	for (const locale of LANGUAGES) {
		test(`${locale}: it holds the address, the language and an id, and nothing else of the form`, async () => {
			const { queued } = await submit({ locale });
			same(queued.length, 1, 'messages');
			same(Object.keys(queued[0]).sort(), ['id', 'locale', 'to'], 'what the message holds');
			same([queued[0].to, queued[0].locale], [FORM.email, locale], 'the address and the language');
			expect(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(queued[0].id), `the id is ${queued[0].id}`);
		});
	}

	test('each form gives its reply an id of its own', async () => {
		const [first, second] = [await submit(), await submit()];
		expect(first.queued[0].id !== second.queued[0].id, 'two forms share an id');
	});

	test('a queue that does not take it: the form counts as sent, and the log says so', async () => {
		const r = await submit({}, { queue: 'refuses' });
		same([r.status, r.json.success, r.mails.length], [200, true, 1], 'the answer');
		same(
			r.log.map(({ level, event }) => [level, event]),
			[['error', 'auto_reply_not_queued']],
			'the log',
		);
	});

	test('a queue that does not answer holds the visitor for five seconds at most', async () => {
		const r = await submit({}, { queue: 'silent' });
		same([r.status, r.json.success, r.mails.length], [200, true, 1], 'the answer');
		same(r.limits.at(-1), 5_000, 'the last limit asked for');
		same(events(r), ['auto_reply_not_queued'], 'the log');
	});
});

describe('2. Out of the queue', () => {
	test('a reply that goes through is sent once, done with, and leaves no line in the log', async () => {
		for (const attempt of [1, 3, WAITS.length + 1]) {
			const r = await tryReply(attempt);
			same([r.fate, r.mails.length, r.written], ['done', 1, ''], `what became of it at try ${attempt}`);
		}
	});

	test('one that Resend cannot take waits longer before each new try, and is given up after the last', async () => {
		const fates: Fate[] = [];
		for (let attempt = 1; attempt <= WAITS.length + 1; attempt++) {
			const r = await tryReply(attempt, { resend: BUSY });
			fates.push(r.fate);
			const isLast = attempt === WAITS.length + 1;
			same(events(r), isLast ? ['auto_reply_failed', 'auto_reply_given_up'] : ['auto_reply_failed'], `the log of try ${attempt}`);
			if (isLast) same([r.log[1].level, r.log[1].attempts], ['error', attempt], 'the line that gives it up');
		}
		same(fates, [30, 120, 300, 600, 1_200, 'done'], 'what became of it at each try');
	});

	test('every try carries the same id, by which Resend sends one mail', async () => {
		const keys = [];
		for (const attempt of [1, 2, 6]) keys.push((await tryReply(attempt, { resend: BUSY })).mails[0].headers.get('idempotency-key'));
		same(keys, Array(3).fill(`auto-reply/${REPLY.id}`), 'the ids');
		const other = await tryReply(1, {}, { ...REPLY, id: 'another' });
		same(other.mails[0].headers.get('idempotency-key'), 'auto-reply/another', 'the id of another reply');
	});

	test('a notification carries no such id: two forms that are alike are two mails', async () => {
		same((await submit()).mails[0].headers.has('idempotency-key'), false, 'whether it has an id');
	});

	test('of several messages each has its own fate', async () => {
		const [waiting, last] = [
			{ body: REPLY, attempts: 2 },
			{ body: { ...REPLY, id: 'last' }, attempts: 6 },
		];
		same((await handOver([waiting, last, waiting], { resend: BUSY })).fates, [120, 'done', 120], 'the fates');
		const r = await handOver([waiting, last]);
		same([r.fates, r.mails.length], [['done', 'done'], 2], 'the fates and the mails');
	});
});

describe('3. The queue itself', () => {
	interface Declared {
		queues: {
			producers: Record<string, unknown>[];
			consumers: { queue: string; max_batch_size: number; max_batch_timeout: number; max_retries: number }[];
		};
	}
	const { queues } = JSON.parse(env.TEST_WRANGLER) as Declared;
	const times = JSON.parse(env.TEST_QUEUE_TIMES) as Record<string, number[]>;

	test('the worker puts replies into one queue and takes them out of the same, one at a time and at once', () => {
		same(queues.producers, [{ queue: QUEUE, binding: 'AUTO_REPLIES' }], 'producers');
		same(
			queues.consumers.map((one) => [one.queue, one.max_batch_size, one.max_batch_timeout]),
			[[QUEUE, 1, 0]],
			'consumers',
		);
	});

	test('it allows one retry for each wait the worker knows', () => {
		same(queues.consumers[0].max_retries, WAITS.length, 'max_retries');
	});

	test('the deploy and both guides hold it to the hour the privacy notice names', () => {
		same(times, { '.github/workflows/deploy-mail-worker.yml': [3_600], 'README.md': [3_600], 'README_EN.md': [3_600] }, 'the seconds');
	});

	test('every try fits into that hour, each taking as long as it may', () => {
		const tries = (WAITS.length + 1) * (CONFIG.email.autoReplyTimeoutMs / 1000);
		const waits = WAITS.reduce((sum, wait) => sum + wait, 0);
		expect(tries + waits < 3_600, `the tries take up to ${tries + waits} seconds`);
	});
});

describe('4. The whole way', () => {
	test("through the runtime's own queue, a form comes to one notification and one reply", async () => {
		const { default: worker } = await import('../src/index');
		const request = () =>
			new Request<unknown, IncomingRequestCfProperties>('https://mail-worker.test/send', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ ...FORM, locale: 'en' }),
			});
		const r = await during({ bindings: { AUTO_REPLIES: env.AUTO_REPLIES } }, async (bindings, deeds) => {
			const response = await worker.fetch(request(), bindings);
			await vi.waitUntil(() => deeds.mails.length > 1, { timeout: 4_000 });
			return response.status;
		});
		same(r.result, 200, 'status');
		same(
			r.mails.map((mail) => mail.to),
			[['first@team.test', 'second@team.test'], FORM.email],
			'whom the mails went to',
		);
		same(r.mails[1].subject, 'Your Message Received - ARTEK', 'the subject of the reply');
		same(r.written, '', 'the log');
	});
});
