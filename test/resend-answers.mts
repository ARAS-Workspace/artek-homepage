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
 * What becomes of a mail for each kind of answer Resend may give, or a gateway
 * that stands before it.
 *
 * A mail is out when Resend names it, and in no other case. One that is not
 * out is worth another try unless Resend refused it: a refusal is a 4xx that
 * says so itself, apart from the two that speak of the moment. Resend's own
 * client reads the answers here, as it does in the deployed worker.
 *
 * Each answer is met three times: by the notification, which decides the
 * answer to the form, and by the auto-reply at its first and at its last try.
 *
 * Usage:
 *   npm test -- test/resend-answers.mts
 */

import { describe, test } from 'vitest';

import { WAITS, events, expect, same, submit, tryReply } from './harness.mts';
import type { Settings } from './harness.mts';

/** An error as Resend writes it: it names itself and repeats its status. */
const error = (status: number, name: string) => ({ status, body: { statusCode: status, name, message: 'to: ziyaretci@example.com' } });

/** What the log calls a mail that is not out. */
const reasonFor = (resend: Settings['resend']) => (resend === 'silent' ? 'timed out' : 'refused');

type Outcome = 'is out' | 'is tried again' | 'is refused';
const ANSWERS: [string, NonNullable<Settings['resend']>, Outcome][] = [
	['200 with an id', { status: 200, body: { id: 'x' } }, 'is out'],
	['200 that is not JSON', { status: 200, body: '<h1>Welcome</h1>' }, 'is tried again'],
	['200 with null', { status: 200, body: 'null' }, 'is tried again'],

	['400', error(400, 'validation_error'), 'is refused'],
	['401', error(401, 'missing_api_key'), 'is refused'],
	['403', error(403, 'invalid_api_key'), 'is refused'],
	['422', error(422, 'validation_error'), 'is refused'],
	['409, the id was used for another mail', error(409, 'invalid_idempotent_request'), 'is refused'],
	['409, a try with the id is under way', error(409, 'concurrent_idempotent_requests'), 'is tried again'],
	['429, too many requests', error(429, 'rate_limit_exceeded'), 'is tried again'],
	['429 that does not repeat its status', { status: 429, body: { message: 'slow down' } }, 'is tried again'],

	['500', error(500, 'application_error'), 'is tried again'],
	['503 that does not repeat its status', { status: 503, body: { message: 'Service Unavailable' } }, 'is tried again'],
	['503 with a page', { status: 503, body: '<h1>503</h1>' }, 'is tried again'],
	['503 with an empty body', { status: 503, body: '' }, 'is tried again'],
	['503 with null', { status: 503, body: 'null' }, 'is tried again'],
	['503 with a list', { status: 503, body: [] }, 'is tried again'],
	['503 with a word', { status: 503, body: '"no"' }, 'is tried again'],

	['no connection', 'unreachable', 'is tried again'],
	['no answer', 'silent', 'is tried again'],
];

describe('1. The notification — it is out, or the form is told that it is not', () => {
	for (const [what, resend, outcome] of ANSWERS) {
		test(`${what}: ${outcome === 'is out' ? '200, and a reply is queued' : '500, and no reply is queued'}`, async () => {
			const r = await submit({}, { resend });
			const isOut = outcome === 'is out';
			same([r.status, r.mails.length, r.queued.length], isOut ? [200, 1, 1] : [500, 1, 0], 'the status, the mails and the replies');
			same(
				r.log.map((line) => [line.event, line.message]),
				isOut ? [] : [['notification_failed', reasonFor(resend)]],
				'the log',
			);
		});
	}
});

describe('2. The auto-reply — it is out, tried again or given up', () => {
	for (const [what, resend, outcome] of ANSWERS) {
		test(`${what}: it ${outcome}`, async () => {
			const [first, last] = [await tryReply(1, { resend }), await tryReply(WAITS.length + 1, { resend })];
			const isLater = outcome === 'is tried again';
			same([first.fate, last.fate], [isLater ? WAITS[0] : 'done', 'done'], 'what became of it at the first and at the last try');
			const failed = outcome === 'is out' ? [] : ['auto_reply_failed'];
			same([events(first), events(last)], [failed, isLater ? [...failed, 'auto_reply_given_up'] : failed], 'the log of the two');
			if (outcome !== 'is out')
				same([first.log[0].message, last.log[0].message], Array(2).fill(reasonFor(resend)), 'the reason in the log');
		});
	}
});

describe('3. What the log says of a mail that is not out', () => {
	const sendings = [
		['the notification', (resend: Settings['resend']) => submit({}, { resend }), 10_000],
		['the auto-reply', (resend: Settings['resend']) => tryReply(1, { resend }), 20_000],
	] as const;

	for (const [what, sending, limit] of sendings) {
		test(`${what}: the name and the status Resend gives, and nothing of what it says in words`, async () => {
			const r = await sending(error(422, 'validation_error'));
			const { level, message, name, status, ...rest } = r.log[0];
			same([level, message, name, status], ['error', 'refused', 'validation_error', 422], 'the line');
			same(Object.keys(rest).sort(), ['event', 'method'], 'what else is in it');
		});

		test(`${what}: one that is never answered is given up on after ${limit / 1000} seconds and told as one that ran out of time`, async () => {
			const r = await sending('silent');
			expect(r.mails[0].isLimited, 'the request came without a limit');
			expect(r.limits.includes(limit), `the limits asked for are ${r.limits.join()}`);
			same([r.log[0].message, r.log[0].name], ['timed out', 'timeout'], 'the line');
		});

		test(`${what}: one that could not be made is not told as one that ran out of time`, async () => {
			const r = await sending('unreachable');
			same([r.log[0].message, r.log[0].name], ['refused', 'application_error'], 'the line');
		});
	}
});
