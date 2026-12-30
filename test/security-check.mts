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
 * The security check of a form: what the worker asks Turnstile, and what it
 * makes of the answer.
 *
 * A form is sent on only when siteverify says that its challenge was solved,
 * and solved on one of the site's own addresses. Every other answer, and none
 * at all, is a 403 in the language of the form with no mail behind it.
 *
 * Usage:
 *   npm test -- test/security-check.mts
 */

import { describe, test } from 'vitest';

import { CONFIG } from '../src/config';
import { getTranslations } from '../src/translations';

import { FORM, LANGUAGES, VISITOR_IP, inLanguage, refused, same, sentNothing, submit } from './harness.mts';
import type { Settings } from './harness.mts';

const [HOSTNAME] = CONFIG.turnstile.expectedHostnames;

/** The form is refused for its check, in each language, and the log holds the one line given. */
async function isTurnedDown(turnstile: Settings['turnstile'], line: Record<string, unknown>): Promise<void> {
	for (const locale of LANGUAGES) {
		const r = await submit({ locale }, { turnstile });
		refused(r, 403, getTranslations(locale).errors.securityVerificationFailed);
		inLanguage(r.json.error ?? '', locale);
		same(r.steps, ['siteverify'], 'the steps');
		sentNothing(r);
		same(r.log.length, 1, 'lines in the log');
		for (const [name, value] of Object.entries(line)) same(r.log[0][name], value, `"${name}" of the line in the log`);
	}
}

describe('1. What Turnstile is asked', () => {
	test("siteverify is given the secret, the form's challenge and the visitor's address, as JSON", async () => {
		const [challenge, ...more] = (await submit()).challenges;
		same(more.length, 0, 'further requests');
		same([challenge.method, challenge.contentType], ['POST', 'application/json'], 'the request');
		same(challenge.body, { secret: 'suite-turnstile-placeholder', response: FORM.turnstileToken, remoteip: VISITOR_IP }, 'its body');
	});
});

describe('2. A challenge that was solved', () => {
	test('it counts on each address of the site', async () => {
		for (const hostname of CONFIG.turnstile.expectedHostnames) {
			const r = await submit({}, { turnstile: { success: true, hostname } });
			same([r.status, r.mails.length, r.written], [200, 1, ''], `the answer for ${hostname}`);
		}
	});

	test('on any other address it is turned down, and the log names the address', async () => {
		for (const hostname of ['example.com', 'localhost', 'other.artek.pages.dev', 'www.artek.tc.example.com', '']) {
			await isTurnedDown({ success: true, hostname }, { level: 'warn', event: 'turnstile_hostname_mismatch', hostname });
		}
	});

	test('without an address it is turned down', async () => {
		await isTurnedDown({ success: true }, { level: 'warn', event: 'turnstile_hostname_mismatch', hostname: null });
	});
});

describe('3. A challenge that was not solved', () => {
	test('it is turned down, and the log holds the codes of Turnstile as a warning', async () => {
		for (const code of ['invalid-input-response', 'missing-input-response', 'timeout-or-duplicate', 'bad-request', 'internal-error']) {
			await isTurnedDown({ success: false, 'error-codes': [code] }, { level: 'warn', event: 'turnstile_rejected', errorCodes: [code] });
		}
	});

	test('it is turned down on an address of the site as well', async () => {
		await isTurnedDown({ success: false, hostname: HOSTNAME }, { level: 'warn', event: 'turnstile_rejected' });
	});

	test("Turnstile refusing the worker's own secret is an error with a name of its own: no form can be sent until it is mended", async () => {
		for (const code of ['invalid-input-secret', 'missing-input-secret']) {
			await isTurnedDown(
				{ success: false, 'error-codes': [code] },
				{ level: 'error', event: 'turnstile_secret_refused', errorCodes: [code] },
			);
		}
	});
});

describe('4. No answer', () => {
	const event = { level: 'warn', event: 'turnstile_siteverify_unreachable' };

	test('Turnstile that cannot be reached turns the form down', async () => {
		await isTurnedDown('unreachable', event);
	});

	test('Turnstile that says nothing is given up on after five seconds', async () => {
		await isTurnedDown('silent', event);
		const r = await submit({}, { turnstile: 'silent' });
		same([r.challenges[0].isLimited, r.limits], [true, [5_000]], 'the limit');
	});

	test('an answer that is not JSON, or says nothing, turns the form down', async () => {
		await isTurnedDown({ status: 502, body: '<h1>Bad gateway</h1>' }, event);
		await isTurnedDown({ status: 200, body: 'null' }, event);
		await isTurnedDown({ status: 200, body: {} }, { level: 'warn', event: 'turnstile_rejected', errorCodes: [] });
	});
});
