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
 * The two mails of a form: the notification to the team and the auto-reply to
 * the visitor.
 *
 * The notification carries what the visitor wrote, every field of it as text
 * and never as markup or as a part of the template. The auto-reply carries
 * none of it: it goes to the address in the form, and whether that is the
 * address of the person who filled it in is not known.
 *
 * Usage:
 *   npm test -- test/mail-content.mts
 */

import { afterEach, describe, test, vi } from 'vitest';

import { FORM, LANGUAGES, REPLY, expect, inLanguage, same, submit, tryReply } from './harness.mts';
import type { Mail } from './harness.mts';

/** The notification of a form with these changes. */
async function notify(changes: Record<string, unknown> = {}): Promise<Mail> {
	const r = await submit(changes);
	same([r.status, r.mails.length], [200, 1], 'the answer and the mails sent');
	return r.mails[0];
}

/** The auto-reply in a language. */
const reply = async (locale: 'tr' | 'en') => (await tryReply(1, {}, { ...REPLY, locale })).mails[0];

/** The values of the notification, in the order the template shows them. */
const valuesOf = ({ html }: Mail) =>
	[...html.matchAll(/<div class="(?:value|message-box)[^"]*">([\s\S]*?)<\/div>/g)].map(([, value]) => value.trim());
const languageOf = ({ html }: Mail) => /<html lang="(\w+)">/.exec(html)?.[1];

/** Every address a mail leads to or loads something from. */
const addressesOf = ({ html }: Mail) =>
	[...new Set([...html.matchAll(/(?:href|src|url)\s*[=(]\s*["']?([^"')\s>]+)/g)].map(([, address]) => address))].sort();

afterEach(() => {
	vi.useRealTimers();
});

describe('1. The notification — to whom it goes', () => {
	test('it goes from the form to every recipient, and is answered to the visitor', async () => {
		const mail = await notify();
		same(mail.from, 'ARTEK Contact Form <contactform@notifications.artek.tc>', 'from');
		same(mail.to, ['first@team.test', 'second@team.test'], 'to');
		same(mail.reply_to, FORM.email, 'reply_to');
		same(mail.subject, `[ARTEK Contact] ${FORM.subject}`, 'subject');
		same(mail.headers.get('authorization'), 'Bearer suite-resend-placeholder', 'the key');
		same([...mail.fields].sort(), ['from', 'html', 'reply_to', 'subject', 'to'], 'the fields it is given');
	});

	test('it is in the language of the form', async () => {
		for (const locale of LANGUAGES) same(languageOf(await notify({ locale })), locale, 'the language of the mail');
	});
});

describe('2. The notification — what it holds', () => {
	for (const locale of LANGUAGES) {
		test(`${locale}: every field of the form is in it, in its place, with no placeholder left`, async () => {
			const mail = await notify({ locale });
			const values = valuesOf(mail).join('\n');
			const places = [FORM.name, FORM.email, FORM.phone, FORM.company, FORM.subject, 'Birinci satır<br>ikinci satır'].map((value) =>
				values.indexOf(value),
			);
			expect(!places.includes(-1), `a field is missing: ${places.join()}`);
			same(
				[...places].sort((a, b) => a - b),
				places,
				'the order of the fields',
			);
			expect(!mail.html.includes('{{'), 'a placeholder is left');
		});

		test(`${locale}: a phone and a company that were not given are a dash`, async () => {
			const values = valuesOf(await notify({ locale, phone: '   ', company: undefined }));
			same(values.filter((value) => value === '-').length, 2, 'dashes');
		});
	}

	test('it says when it was sent, by the clock in Istanbul', async () => {
		// The day in Istanbul has begun while it is still the evening before in UTC.
		vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-06-30T21:05:00Z') });
		const time = valuesOf(await notify()).at(-1) ?? '';
		expect(/^1 Temmuz 2026\D+00:05$/.test(time), `the time in the mail is ${time}`);
	});
});

describe('3. The notification — what a visitor writes stays a text', () => {
	test('markup in any field is shown, not used', async () => {
		const typed = `<b title="x">Ayşe & O'Neil</b>`;
		const shown = '&lt;b title=&quot;x&quot;&gt;Ayşe &amp; O&#039;Neil&lt;/b&gt;';
		for (const field of ['name', 'phone', 'company', 'subject', 'message']) {
			const { html } = await notify({ [field]: typed });
			expect(html.includes(shown) && !html.includes(typed), `the ${field} is not shown as it was written`);
		}
		const { html } = await notify({ email: "o'neil&x@example.com" });
		expect(html.includes('o&#039;neil&amp;x@example.com') && !html.includes("o'neil&x@"), 'the email is not shown as it was written');
	});

	test("a placeholder of the template stays as it was written, and so do the patterns of the language's own replace", async () => {
		const typed = '{{SUBJECT}} {{TIMESTAMP}} {{OTHER}} $& $$ $1 $`';
		const { html } = await notify({ name: typed, message: typed });
		same(html.split(typed.replace('&', '&amp;')).length - 1, 2, 'places the text is found at');
	});

	test('fields that name each other do not grow the mail', async () => {
		const many = (name: string, times: number) => `{{${name}}}`.repeat(times);
		const { html } = await notify({
			name: many('PHONE', 10),
			phone: many('COMPANY', 3),
			company: many('SUBJECT', 18),
			subject: many('MESSAGE', 18),
			message: 'x'.repeat(5000),
		});
		const usual = (await notify({ message: 'x'.repeat(5000) })).html.length;
		expect(html.length < usual + 1000, `the mail is ${html.length} characters, a usual one ${usual}`);
	});
});

describe('4. The auto-reply', () => {
	const SUBJECTS = { tr: 'Mesajınız Alındı - ARTEK', en: 'Your Message Received - ARTEK' };
	const LINKS = {
		tr: ['https://artek.tc', 'mailto:info@artek.tc'],
		en: ['https://www.artek.tc/en', 'mailto:info@artek.tc'],
	};

	for (const locale of LANGUAGES) {
		test(`${locale}: it goes to the address in the form alone, in the language of the form`, async () => {
			const mail = await reply(locale);
			same(mail.from, 'ARTEK <contactform@notifications.artek.tc>', 'from');
			same(mail.to, FORM.email, 'to');
			same([mail.subject, languageOf(mail)], [SUBJECTS[locale], locale], 'the subject and the language');
			inLanguage(mail.subject, locale);
			same(mail.headers.get('authorization'), 'Bearer suite-resend-placeholder', 'the key');
			same([...mail.fields].sort(), ['from', 'html', 'subject', 'to'], 'the fields it is given');
			expect(!mail.html.includes('{{'), 'a placeholder is left');
		});

		test(`${locale}: it leads to the site in that language, and loads nothing from anywhere`, async () => {
			same(addressesOf(await reply(locale)), LINKS[locale], 'the addresses in the mail');
		});

		test(`${locale}: it is the same for everyone and holds nothing of the form, the address included`, async () => {
			const mail = await reply(locale);
			const other = (await tryReply(1, {}, { id: 'other', to: 'other@example.com', locale })).mails[0];
			same(mail.html === other.html && mail.subject === other.subject, true, 'the same mail');
			expect(!mail.html.includes(FORM.email), 'the address is in the mail');
		});
	}
});
