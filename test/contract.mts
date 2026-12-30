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
 * The contract of the contact form.
 *
 * `src/index.ts` opens by describing the pipeline a form goes through and calls
 * its order load-bearing. This file is that description made executable: who
 * may call, with which method and body, what a form may hold, in which language
 * it is answered, and what a form that is accepted comes to. Sections follow
 * the pipeline, so a failure names the stage that broke.
 *
 * What becomes of a form's challenge is in security-check.mts, the mails in
 * mail-content.mts, and the auto-reply after the answer in
 * auto-reply-queue.mts.
 *
 * Usage:
 *   npm test -- test/contract.mts
 *   npm test -- test/contract.mts -t "4. The fields"
 */

import { env } from 'cloudflare:workers';
import { describe, test } from 'vitest';

import { CONFIG } from '../src/config';
import { getTranslations } from '../src/translations';
import type { Env } from '../src/types';

import {
	FOREIGN_ORIGIN,
	FORM,
	LANGUAGES,
	MAX_BODY_BYTES,
	SITE,
	call,
	events,
	expect,
	header,
	inLanguage,
	inPieces,
	refused,
	same,
	sentNothing,
	submit,
} from './harness.mts';
import type { Answered } from './harness.mts';

const { validation: LIMITS } = CONFIG;
const allowOrigin = (r: Answered) => header(r, 'access-control-allow-origin');

/** A form as text that is exactly `bytes` long, filled up in a field the worker does not know. */
function formOfSize(bytes: number): string {
	const frame = new TextEncoder().encode(JSON.stringify({ ...FORM, filler: '' })).byteLength;
	return JSON.stringify({ ...FORM, filler: 'x'.repeat(bytes - frame) });
}

/** Bindings that break in the worker's hands, which it has no answer of its own for. */
const BREAKING: Partial<Env> = {
	get RESEND_API_KEY(): string {
		throw new Error('a fault the worker did not foresee');
	},
};

describe("0. Ground — the suite's own bindings, the contract's own values", () => {
	test('the worker is called with the bindings the configuration pins', () => {
		same(env.ENVIRONMENT, 'production', 'ENVIRONMENT');
		// Judged without being printed: a developer's .dev.vars holds real ones.
		expect(env.RESEND_API_KEY === 'suite-resend-placeholder', 'RESEND_API_KEY is not the placeholder');
		expect(env.TURNSTILE_SECRET_KEY === 'suite-turnstile-placeholder', 'TURNSTILE_SECRET_KEY is not the placeholder');
		expect(env.RECIPIENT_EMAILS === 'first@team.test, second@team.test,', 'RECIPIENT_EMAILS are not the placeholders');
	});

	// The names and numbers the site, its privacy notice and the guides are
	// written against. Everywhere else the suites read them from src/config.ts;
	// this is the one place that says what they are, so that changing one is
	// something done on purpose.
	test('the configuration holds the values this contract names', () => {
		const hostnames = ['www.artek.tc', 'artek.tc', 'artek.pages.dev', 'preview.artek.pages.dev'];
		same(
			CONFIG.cors.allowedOrigins,
			hostnames.map((name) => `https://${name}`),
			'cors.allowedOrigins',
		);
		same(CONFIG.turnstile.expectedHostnames, hostnames, 'turnstile.expectedHostnames');
		same(LIMITS.maxRequestBodySize, 32768, 'validation.maxRequestBodySize');
		same(LIMITS.name, { min: 2, max: 100 }, 'validation.name');
		same(LIMITS.email, { max: 254 }, 'validation.email');
		same(LIMITS.phone, { max: 40 }, 'validation.phone');
		same(LIMITS.company, { max: 200 }, 'validation.company');
		same(LIMITS.subject, { min: 3, max: 200 }, 'validation.subject');
		same(LIMITS.message, { min: 10, max: 5000 }, 'validation.message');
		same(CONFIG.localization, { supportedLocales: ['tr', 'en'], defaultLocale: 'tr' }, 'localization');
	});
});

describe('1. CORS and preflight — an allowlist, never a wildcard', () => {
	test('a preflight from each address of the site is answered 204 with the allowlist headers', async () => {
		for (const origin of CONFIG.cors.allowedOrigins) {
			const r = await call({ method: 'OPTIONS', origin });
			same([r.status, r.text], [204, ''], `the answer to ${origin}`);
			same(allowOrigin(r), origin, 'Allow-Origin');
			same(header(r, 'access-control-allow-methods'), 'POST, OPTIONS', 'Allow-Methods');
			same(header(r, 'access-control-allow-headers'), 'Content-Type', 'Allow-Headers');
			same(header(r, 'access-control-max-age'), '86400', 'Max-Age');
			same(header(r, 'vary'), 'Origin', 'Vary');
		}
	});

	test('a preflight from any other origin gets 204 and no allowance', async () => {
		const others = [
			FOREIGN_ORIGIN,
			'http://www.artek.tc',
			'https://artek.tc.example.com',
			'https://other.artek.pages.dev',
			'null',
			...CONFIG.cors.devOrigins,
		];
		for (const origin of others) {
			const r = await call({ method: 'OPTIONS', origin });
			same([r.status, allowOrigin(r), header(r, 'vary')], [204, '', 'Origin'], `the answer to ${origin}`);
		}
	});

	test('a preflight with no Origin gets Vary and no allowance', async () => {
		const r = await call({ method: 'OPTIONS', origin: null });
		same([r.status, allowOrigin(r), header(r, 'vary')], [204, '', 'Origin'], 'the answer');
	});

	test('every answer is open to the site and closed to another origin, whatever it says', async () => {
		const answers: [number, (origin: string) => Promise<Answered>][] = [
			[200, (origin) => submit({}, { origin })],
			[400, (origin) => submit({ name: '' }, { origin })],
			[403, (origin) => submit({}, { origin, turnstile: { success: false } })],
			[405, (origin) => call({ method: 'GET', origin })],
			[413, (origin) => call({ body: formOfSize(MAX_BODY_BYTES + 1), origin })],
			[500, (origin) => submit({}, { origin, resend: 'unreachable' })],
			[500, (origin) => submit({}, { origin, bindings: BREAKING })],
		];
		for (const [status, ask] of answers) {
			const [own, foreign] = [await ask(SITE), await ask(FOREIGN_ORIGIN)];
			same([own.status, allowOrigin(own), header(own, 'vary')], [status, SITE, 'Origin'], 'the answer to the site');
			same([foreign.status, allowOrigin(foreign), header(foreign, 'vary')], [status, '', 'Origin'], 'the answer to another origin');
		}
	});
});

describe('2. The request — its method, its path and its type', () => {
	test('a method that is neither POST nor OPTIONS is 405 and names the two', async () => {
		for (const method of ['GET', 'HEAD', 'PUT', 'PATCH', 'DELETE']) {
			const r = await call({ method });
			same([r.status, header(r, 'allow')], [405, 'POST, OPTIONS'], `the answer to ${method}`);
			if (method !== 'HEAD') refused(r, 405, 'Method not allowed');
			sentNothing(r);
		}
	});

	test('there is one endpoint: the path is not looked at', async () => {
		for (const path of ['/', '/send', '/anything/else?at=all']) same((await submit({}, { path })).status, 200, `the answer at ${path}`);
	});

	test('a body that is not declared as JSON is 400', async () => {
		for (const type of ['', 'text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x']) {
			const r = await submit({}, { headers: { 'Content-Type': type } });
			refused(r, 400, 'Content-Type must be application/json');
			sentNothing(r);
		}
	});

	test('a charset beside the type is no obstacle', async () => {
		same((await submit({}, { headers: { 'Content-Type': 'application/json; charset=utf-8' } })).status, 200, 'status');
	});
});

describe('3. The body — bounded while it is read', () => {
	test('a declared length over the cap is 413, and the body is not read', async () => {
		const sent: { isRead?: boolean } = {};
		const r = await call({ body: inPieces(JSON.stringify(FORM), { sent }), headers: { 'Content-Length': String(MAX_BODY_BYTES + 1) } });
		refused(r, 413, 'Request body too large');
		same(sent.isRead ?? false, false, 'whether the body was read');
		sentNothing(r);
	});

	test('a body over the cap that declares no length is 413, and is read to its end', async () => {
		const sent: { isRead?: boolean } = {};
		const r = await call({ body: inPieces(formOfSize(3 * MAX_BODY_BYTES), { sent }) });
		refused(r, 413, 'Request body too large');
		same(sent.isRead, true, 'whether the body was read to its end');
		sentNothing(r);
	});

	test('a body that declares less than it holds is held to the same cap', async () => {
		const r = await call({ body: inPieces(formOfSize(MAX_BODY_BYTES + 1)), headers: { 'Content-Length': '10' } });
		refused(r, 413, 'Request body too large');
	});

	test('a body at the cap is taken, and one byte more is not', async () => {
		same((await call({ body: formOfSize(MAX_BODY_BYTES) })).status, 200, 'status at the cap');
		same((await call({ body: inPieces(formOfSize(MAX_BODY_BYTES)) })).status, 200, 'status at the cap, in pieces');
		same((await call({ body: formOfSize(MAX_BODY_BYTES + 1) })).status, 413, 'status one byte over');
		same((await call({ body: inPieces(formOfSize(MAX_BODY_BYTES + 1)) })).status, 413, 'status one byte over, in pieces');
	});

	test('the largest form the site can send fits', async () => {
		const quotes = (count: number) => '"'.repeat(count);
		const largest = {
			name: quotes(100),
			phone: quotes(40),
			company: quotes(200),
			subject: quotes(200),
			message: quotes(5000),
			turnstileToken: 't'.repeat(2048),
		};
		same((await submit(largest)).status, 200, 'status');
	});

	test('a letter that is split between two pieces arrives whole', async () => {
		const r = await call({ body: inPieces(JSON.stringify(FORM), { size: 1 }) });
		same(r.status, 200, 'status');
		expect(r.mails[0].html.includes(FORM.name), 'the name is not in the mail as it was written');
	});

	test('what is not JSON is 400, and so is no body', async () => {
		for (const body of ['', 'x', '{', JSON.stringify(FORM).slice(0, -1), null]) {
			const r = await call({ body, headers: { 'Content-Type': 'application/json' } });
			refused(r, 400, 'Invalid JSON in request body');
			sentNothing(r);
		}
	});

	test('an upload that breaks off is 400, or 413 when it was over the cap by then', async () => {
		const early = await call({ body: inPieces(formOfSize(MAX_BODY_BYTES), { breaksAfter: 8192 }) });
		refused(early, 400, 'Invalid JSON in request body');
		const late = await call({ body: inPieces(formOfSize(3 * MAX_BODY_BYTES), { breaksAfter: 2 * MAX_BODY_BYTES }) });
		refused(late, 413, 'Request body too large');
	});
});

describe('4. The fields — the first that fails decides, in the language of the form', () => {
	test('JSON that is no form is 400 in Turkish', async () => {
		for (const body of ['null', '[]', '"form"', '5', 'true']) {
			const r = await call({ body });
			refused(r, 400, getTranslations('tr').validation.invalidRequest);
			sentNothing(r);
		}
	});

	/** Each field with values that are refused, by the sentence that refuses them. */
	const REFUSED = {
		nameMinLength: { name: [undefined, null, 5, '', 'x', '  x  '] },
		nameMaxLength: { name: ['x'.repeat(101)] },
		invalidEmail: {
			email: [undefined, null, 5, '', 'ada', 'ada@example', '@example.com', 'ada@example.com ada', `${'a'.repeat(243)}@example.com`],
		},
		phoneMaxLength: { phone: ['5'.repeat(41)] },
		companyMaxLength: { company: ['x'.repeat(201)] },
		subjectMinLength: { subject: [undefined, null, 5, '', 'xx', '\n\nxx\n\n'] },
		subjectMaxLength: { subject: ['x'.repeat(201)] },
		messageMinLength: { message: [undefined, null, 5, '', 'x'.repeat(9), `${'x'.repeat(9)}   `] },
		messageMaxLength: { message: ['x'.repeat(5001)] },
		captchaMissing: { turnstileToken: [undefined, null, 5, '', '   '] },
		invalidRequest: { phone: [5, {}, ['5']], company: [5, {}, false] },
	} as const;

	for (const locale of LANGUAGES) {
		const { validation } = getTranslations(locale);

		test(`${locale}: every value a field may not hold is refused with the field's own sentence, and the challenge is not spent`, async () => {
			for (const [sentence, fields] of Object.entries(REFUSED)) {
				for (const [field, values] of Object.entries(fields)) {
					for (const value of values) {
						const r = await submit({ locale, [field]: value });
						refused(r, 400, validation[sentence as keyof typeof REFUSED]);
						same(r.steps, [], `what the worker reached for with ${field} ${JSON.stringify(value)?.slice(0, 40)}`);
					}
				}
			}
		});

		test(`${locale}: the sentences are in the language, differ from each other and name the limit`, () => {
			const said = Object.values(validation);
			same(new Set(said).size, said.length, 'different sentences');
			for (const sentence of said) inLanguage(sentence, locale);
			for (const [name, limits] of Object.entries(LIMITS)) {
				if (typeof limits === 'number' || name === 'email') continue;
				for (const [end, limit] of Object.entries(limits)) {
					const sentence = validation[`${name}${end === 'min' ? 'Min' : 'Max'}Length` as keyof typeof REFUSED];
					expect(sentence.includes(` ${limit} `), `the limit ${limit} is not in: ${sentence}`);
				}
			}
		});
	}

	test('of several fields that fail, the one the form shows first is named', async () => {
		const { validation } = getTranslations('en');
		const wrong: Record<string, unknown> = {
			name: '',
			email: '',
			phone: 5,
			company: 'x'.repeat(201),
			subject: '',
			message: '',
			turnstileToken: '',
		};
		const said = [
			'nameMinLength',
			'invalidEmail',
			'invalidRequest',
			'companyMaxLength',
			'subjectMinLength',
			'messageMinLength',
			'captchaMissing',
		] as const;
		for (const [index, field] of Object.keys(wrong).entries()) {
			refused(await submit({ ...wrong, locale: 'en' }), 400, validation[said[index]]);
			delete wrong[field];
		}
	});

	test('each field is taken at its limits', async () => {
		const [shortest, longest] = [
			{ name: 'xx', subject: 'xxx', message: 'x'.repeat(10), phone: '5', company: 'x' },
			{
				name: 'x'.repeat(100),
				email: `${'a'.repeat(242)}@example.com`,
				phone: '5'.repeat(40),
				company: 'x'.repeat(200),
				subject: 'x'.repeat(200),
				message: 'x'.repeat(5000),
			},
		];
		for (const changes of [shortest, longest]) same((await submit(changes)).status, 200, 'status');
	});

	test('the white space around a value does not count and is not carried on', async () => {
		const padded = (value: string) => `  ${value}\t `;
		const r = await submit({
			name: padded('x'.repeat(100)),
			email: padded(FORM.email),
			phone: padded('5'.repeat(40)),
			company: padded('y'.repeat(200)),
			subject: padded('Bilgi isteği'),
			turnstileToken: padded('token'),
		});
		same(r.status, 200, 'status');
		same([r.mails[0].reply_to, r.queued[0].to], [FORM.email, FORM.email], 'the address');
		same(r.mails[0].subject, '[ARTEK Contact] Bilgi isteği', 'the subject');
		same(r.challenges[0].body.response, 'token', 'the challenge');
		for (const value of ['x'.repeat(100), '5'.repeat(40), 'y'.repeat(200)]) {
			expect(r.mails[0].html.includes(`>${value}<`), `${value.slice(0, 5)}… is not in the mail without its white space`);
		}
	});

	test('a field that need not be there may be absent, null or empty', async () => {
		for (const value of [undefined, null, '', '   ']) same((await submit({ phone: value, company: value })).status, 200, 'status');
	});

	test('the line breaks of the subject become a space: it ends up in the header of a mail', async () => {
		const r = await submit({ subject: 'Bilgi\r\nBcc: other@example.com\n\nisteği' });
		same(r.mails[0].subject, '[ARTEK Contact] Bilgi Bcc: other@example.com isteği', 'the subject');
	});

	test('an address that carries more than itself is refused', async () => {
		const carrying = [
			'A prize at example.net<other@example.com>',
			'prize<other@example.com>',
			'"Prize"other@example.com',
			'first,other@example.com',
			'other@example.com(prize)',
			'x:other@example.com;',
			'a[b]@example.com',
			'a\\b@example.com',
			'other@exam"ple.com',
			'other@example.com<x',
			'other@@example.com',
			'other@example.com\nBcc:x',
		];
		for (const email of carrying) {
			const r = await submit({ email });
			refused(r, 400, getTranslations('tr').validation.invalidEmail);
			sentNothing(r);
		}
	});

	test('an address that is only itself is taken, whatever its letters', async () => {
		for (const email of ["o'neil+site@example.co.uk", 'ada_l.deneme-1@xn--rnek-5qa.com.tr', 'ışık@örnek.com.tr']) {
			const r = await submit({ email });
			same([r.status, r.queued[0]?.to], [200, email], `the answer to ${email}`);
		}
	});

	test('a language the worker does not have, or none, counts as Turkish', async () => {
		for (const locale of [undefined, null, '', 'de', 'EN', 'en-US', 5, ['en']]) {
			refused(await submit({ locale, name: '' }), 400, getTranslations('tr').validation.nameMinLength);
			same((await submit({ locale })).queued[0]?.locale, 'tr', 'the language of the reply');
		}
	});
});

describe('5. A form that is accepted', () => {
	for (const locale of LANGUAGES) {
		test(`${locale}: it is answered 200 in its language, in the shape the site reads`, async () => {
			const r = await submit({ locale });
			same([r.status, r.json], [200, { success: true, message: getTranslations(locale).success.messageSent }], 'the answer');
			same(header(r, 'content-type'), 'application/json; charset=utf-8', 'Content-Type');
			inLanguage(r.json.message ?? '', locale);
		});
	}

	test('its challenge is checked, then the team is mailed, then the reply is queued, each once', async () => {
		same((await submit()).steps, ['siteverify', 'mail', 'queue'], 'the steps');
	});

	test('a field the worker does not know changes nothing', async () => {
		const r = await submit({ to: 'other@example.com', cc: 'other@example.com', isAdmin: true });
		same([r.status, r.steps], [200, ['siteverify', 'mail', 'queue']], 'the answer');
		expect(!JSON.stringify([r.mails, r.queued]).includes('other@example.com'), 'an unknown field was carried on');
	});
});

describe('6. A worker that cannot send', () => {
	const settings: [string, string, Partial<Env>][] = [
		['no key of Resend', 'resend_not_configured', { RESEND_API_KEY: undefined }],
		['an empty key of Resend', 'resend_not_configured', { RESEND_API_KEY: '' }],
		['no recipients', 'recipients_not_configured', { RECIPIENT_EMAILS: undefined }],
		['recipients that name nobody', 'recipients_not_configured', { RECIPIENT_EMAILS: ' , ,' }],
	];
	for (const [what, event, bindings] of settings) {
		test(`${what}: 500 in the language of the form, no mail, and the log says why`, async () => {
			for (const locale of LANGUAGES) {
				const r = await submit({ locale }, { bindings });
				refused(r, 500, getTranslations(locale).errors.internalServerError);
				inLanguage(r.json.error ?? '', locale);
				sentNothing(r);
				same(
					r.log.map((line) => [line.level, line.event]),
					[['error', event]],
					'the log',
				);
			}
		});
	}

	test('a mail to the team that does not go out: 500 in the language of the form, and no reply is queued', async () => {
		for (const locale of LANGUAGES) {
			const r = await submit({ locale }, { resend: 'unreachable' });
			refused(r, 500, getTranslations(locale).errors.emailSendFailed);
			inLanguage(r.json.error ?? '', locale);
			same(r.steps, ['siteverify', 'mail'], 'the steps');
			same(events(r), ['notification_failed'], 'the log');
		}
	});

	test('a fault the worker did not foresee is a 500 the site can read, and is logged', async () => {
		const r = await submit({}, { bindings: BREAKING });
		refused(r, 500, 'Internal server error');
		sentNothing(r);
		same(r.log, [{ method: 'error', level: 'error', event: 'unhandled_error', message: 'a fault the worker did not foresee' }], 'the log');
	});
});
