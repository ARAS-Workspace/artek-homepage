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
 * What the worker writes to its log.
 *
 * The log is where a failure is followed, and it is kept for days. So it names
 * what happened and why, and holds nothing of the person who filled in the
 * form: not what they wrote, not their address, not their IP. The site's
 * privacy notice and the guides say so. Each way a form or a reply can end is
 * taken here once, with a visitor whose every value would be found.
 *
 * Usage:
 *   npm test -- test/log.mts
 */

import { env } from 'cloudflare:workers';
import { describe, test } from 'vitest';

import { FORM, REPLY, VISITOR_IP, expect, same, submit, tryReply } from './harness.mts';
import type { Deeds } from './harness.mts';

/** A refusal of Resend that repeats everything it was given, the way its sentences can. */
const quoting = (status: number) => ({
	status,
	body: { statusCode: status, name: 'validation_error', message: `not accepted: ${Object.values(FORM).join(' ')} ${VISITOR_IP}` },
});

/** Every way that leaves a line in the log, with the lines it leaves. */
const WAYS: [string, () => Promise<Deeds>, string[]][] = [
	[
		'a challenge that was not solved',
		() => submit({}, { turnstile: { success: false, 'error-codes': ['timeout-or-duplicate'] } }),
		['warn turnstile_rejected'],
	],
	[
		'a challenge solved elsewhere',
		() => submit({}, { turnstile: { success: true, hostname: 'example.net' } }),
		['warn turnstile_hostname_mismatch'],
	],
	[
		'a secret Turnstile refuses',
		() => submit({}, { turnstile: { success: false, 'error-codes': ['invalid-input-secret'] } }),
		['error turnstile_secret_refused'],
	],
	['Turnstile that cannot be reached', () => submit({}, { turnstile: 'unreachable' }), ['warn turnstile_siteverify_unreachable']],
	['no key of Resend', () => submit({}, { bindings: { RESEND_API_KEY: '' } }), ['error resend_not_configured']],
	['no recipients', () => submit({}, { bindings: { RECIPIENT_EMAILS: '' } }), ['error recipients_not_configured']],
	['a notification Resend refuses', () => submit({}, { resend: quoting(422) }), ['error notification_failed']],
	['a notification without an answer', () => submit({}, { resend: 'silent' }), ['error notification_failed']],
	['a queue that takes no message', () => submit({}, { queue: 'refuses' }), ['error auto_reply_not_queued']],
	['a reply Resend refuses', () => tryReply(1, { resend: quoting(422) }), ['error auto_reply_failed']],
	['a reply Resend cannot take now', () => tryReply(1, { resend: quoting(503) }), ['error auto_reply_failed']],
	['a reply that is given up', () => tryReply(6, { resend: quoting(503) }), ['error auto_reply_failed', 'error auto_reply_given_up']],
	['a reply sent in development', () => submit({}, { bindings: { ENVIRONMENT: 'development' } }), ['info auto_reply_redirected']],
];

const PRIVATE = [...Object.entries(FORM).filter(([field]) => field !== 'locale'), ['IP', VISITOR_IP], ['id of the reply', REPLY.id]];
const SECRET = [env.RESEND_API_KEY, env.TURNSTILE_SECRET_KEY, 'team.test'];

describe('1. The lines', () => {
	for (const [what, take, lines] of WAYS) {
		test(`${what}: ${lines.join(', ')}`, async () => {
			const { log, written } = await take();
			same(
				log.map(({ level, event }) => `${level} ${event}`),
				lines,
				'the lines',
			);
			// The level decides how Cloudflare shows a line, and it is the console's.
			for (const { level, method } of log) same(method, level === 'info' ? 'log' : level, `the console method of a line of level ${level}`);
			for (const [field, value] of PRIVATE) {
				for (const part of value.split('\n')) expect(!written.includes(part), `the ${field} of the visitor is in the log`);
			}
			for (const secret of SECRET) expect(!written.includes(secret), 'a secret of the worker is in the log');
		});
	}
});

describe('2. No line', () => {
	test('a form that is sent and a reply that is out leave none', async () => {
		same([(await submit()).written, (await tryReply(1)).written], ['', ''], 'the log');
	});

	test('neither does a form that is refused for what it holds: it is the visitor who mends it', async () => {
		same((await submit({ email: 'x' })).written, '', 'the log');
	});
});
