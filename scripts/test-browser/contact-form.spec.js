// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 *  █████╗ ██████╗  █████╗ ███████╗
 * ██╔══██╗██╔══██╗██╔══██╗██╔════╝
 * ███████║██████╔╝███████║███████╗
 * ██╔══██║██╔══██╗██╔══██║╚════██║
 * ██║  ██║██║  ██║██║  ██║███████║
 * ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝
 *
 * Copyright (C) 2026 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of ARTEK Homepage.
 *
 * ARTEK Homepage is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

/**
 * The contact form of the site, as a visitor fills it in and as the mail
 * worker receives it. It stands beside the site and not in the shared tools:
 * the form is this site's alone. It is run with the browser suite of the
 * tools, on the same builds and in the same engines.
 *
 * What is held to is what goes out, once and as it was written, and what the
 * visitor is told when it cannot: that the security check did not come, or
 * which field is wrong. The check has its place from the start, and is whole
 * on a phone. The sentences and the names of the fields are read
 * from the file the page reads them from.
 *
 * The mail worker is stood in for, so a run sends no mail, and the security
 * check is as well (stand-ins.js of the tools).
 */

import { expect, at, LOCALES } from '../../tools/scripts/test-browser/hydration.js';
import { PHONES, spinnerOf, test as base, textsOf } from '../../tools/scripts/test-browser/stand-ins.js';

/** What the mail worker says of a mail it took. */
const TAKEN = 'The mail was taken.';
/** The most characters a subject may hold. */
const SUBJECT = 200;

/** What a visitor writes, by the name of the field. */
const WRITTEN = { name: 'Ada Example', email: 'ada@example.com', phone: '0 555 000 00 00', company: 'Example', subject: 'A question', message: 'This is what the visitor wants to say.' };

const test = base.extend({
  /** The form of the page that is open, and what reached the mail worker. */
  form: async ({ context, page, baseURL, check, listening }, use) => {
    const mails = [];
    // The build was given an address of the worker, and no test names it: it is where the page posts to.
    await context.route(({ origin }) => origin !== new URL(baseURL).origin, (route) => {
      const request = route.request();
      if (request.method() !== 'POST') return route.fallback();
      mails.push(request.postDataJSON());
      return route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: { success: true, message: TAKEN } });
    });
    let t;
    const form = {
      mails,
      open: async (language) => {
        t = textsOf('src/pages/contact', language).contactPage.form;
        await check.opened(at(language, '/contact'));
        return t;
      },
      field: (name) => page.locator('form').getByLabel(t[name].label, { exact: true }),
      /** Puts the texts in as a paste does: what a field does not take is dropped. */
      write: async (texts) => {
        for (const [name, text] of Object.entries(texts)) {
          await form.field(name).fill('');
          await form.field(name).focus();
          await page.keyboard.insertText(text);
        }
      },
      get send() {
        return page.getByRole('button', { name: t.submit, exact: true });
      },
      get again() {
        return page.getByRole('button', { name: t.checkAgain });
      },
    };
    await use(form);
    expect(listening, 'what the page wrote or threw').toEqual([]);
  },
});

for (const language of LOCALES) {
  test.describe(`the contact form, in ${language}`, () => {
    test('what was written goes out once, with the token of the check and the language of the page', async ({ page, check, form }) => {
      await form.open(language);
      await form.write(WRITTEN);
      await expect(form.send).toBeEnabled();
      await check.wait();
      await form.send.click();
      await expect(page.getByText(TAKEN)).toBeVisible();
      expect(form.mails).toEqual([{ ...WRITTEN, turnstileToken: 'pass-1', locale: language }]);
      for (const name of Object.keys(WRITTEN)) await expect(form.field(name)).toHaveValue('');
      // A token is good for one mail: the next one waits for another.
      await expect(form.send).toBeDisabled();
      await check.pass();
      await expect(form.send).toBeEnabled();
    });

    test('the check has its place before it is there, with a spinner: what stands under it does not move', async ({ page, check, form }) => {
      const letCome = check.hold();
      await check.wait();
      check.empty();
      await form.open(language);
      await expect(spinnerOf(page, language)).toBeVisible();
      const before = await form.send.boundingBox();
      await letCome();
      await expect(check.widget, 'the widget, with nothing in it').toBeAttached();
      await expect(spinnerOf(page, language), 'the spinner, for a screen reader').toHaveCount(0);
      await expect(spinnerOf(page, language, false), 'the spinner, on the screen').toBeVisible();
      expect(await form.send.boundingBox(), 'the button to send, under a widget with nothing in it').toEqual(before);
      await check.fill();
      expect(await form.send.boundingBox(), 'the button to send, under the widget').toEqual(before);
    });

    test('the check is whole on a phone of any width, and as wide as the fields where they are narrower', async ({ page, check, form }) => {
      await check.wait();
      const t = await form.open(language);
      await expect(check.widget).toBeVisible();
      /** The room between the widget and the text under it. */
      const under = async () => {
        const [widget, text] = [await check.widget.boundingBox(), await page.getByText(t.privacy.before.trim()).boundingBox()];
        return Math.round(text.y - widget.y - widget.height);
      };
      await check.seenAt(1280);
      const room = await under();
      const wrong = {};
      for (const width of PHONES) {
        const { cut, squeezed, drawn } = await check.seenAt(width);
        const field = (await form.field('message').boundingBox()).width;
        const more = (await under()) - room;
        if (cut > 0 || squeezed > 0 || Math.abs(drawn - Math.min(300, field)) > 1 || Math.abs(more) > 1) wrong[width] = { cut, squeezed, drawn, field, more };
      }
      expect(wrong, 'the widget that is cut off, squeezed, narrower than it could be or over an empty strip, by the width of the screen').toEqual({});
    });

    test('a check whose script does not come is said, and the button asks for it again: what was written stands', async ({ page, check, form }) => {
      check.lose();
      const t = await form.open(language);
      await form.write(WRITTEN);
      await expect(page.getByText(t.checkNotLoaded)).toBeVisible();
      await expect(spinnerOf(page, language, false), 'the spinner, once nothing is on its way').toHaveCount(0);
      await expect(form.send).toBeDisabled();
      const asked = check.asked;
      await form.again.click();
      await expect.poll(() => check.asked, 'how often the script was asked for').toBe(asked + 1);
      await expect(page.getByText(t.checkNotLoaded)).toBeVisible();
      check.find();
      await form.again.click();
      await expect(form.send).toBeEnabled();
      await expect(page.getByText(t.checkNotLoaded)).toHaveCount(0);
      await form.send.click();
      await expect(page.getByText(TAKEN)).toBeVisible();
      expect(form.mails).toEqual([{ ...WRITTEN, turnstileToken: 'pass-1', locale: language }]);
    });

    test('a check that hangs is said after ten seconds, and one that comes after all takes the sentence away', async ({ page, check, form }) => {
      const letCome = check.hold();
      await check.wait();
      await page.clock.install();
      const t = await form.open(language);
      await page.clock.fastForward(10_000);
      await expect(page.getByText(t.checkNotLoaded)).toBeVisible();
      await letCome();
      await expect(check.widget).toBeVisible();
      await expect(page.getByText(t.checkNotLoaded)).toHaveCount(0);
      await expect(form.send).toBeDisabled();
      await check.pass();
      await expect(form.send).toBeEnabled();
    });

    test('a check that fails takes its token back, and the button brings a new one', async ({ page, check, form }) => {
      const t = await form.open(language);
      await expect(form.send).toBeEnabled();
      await check.fail();
      await expect(page.getByText(t.checkFailed)).toBeVisible();
      await expect(form.send).toBeDisabled();
      await form.again.click();
      await expect(form.send).toBeEnabled();
      await expect(page.getByText(t.checkFailed)).toHaveCount(0);
      await expect(check.widget).toHaveCount(1);
    });

    test('a subject that is too long is taken whole, and said to be so before anything is sent', async ({ page, form }) => {
      const long = 'k'.repeat(SUBJECT + 1);
      const t = await form.open(language);
      await form.write({ ...WRITTEN, subject: long });
      await expect(form.field('subject')).toHaveValue(long);
      await form.send.click();
      await expect(page.getByText(t.validation.subjectMaxLength)).toBeVisible();
      expect(form.mails).toEqual([]);
      const fits = 'k'.repeat(SUBJECT);
      await form.write({ subject: fits });
      await expect(page.getByText(t.validation.subjectMaxLength)).toHaveCount(0);
      await form.send.click();
      await expect(page.getByText(TAKEN)).toBeVisible();
      expect(form.mails.map(({ subject }) => subject)).toEqual([fits]);
    });

    test('a form that is stopped after one that was sent: the word of the first goes, and the first wrong field is read with its sentence', async ({ page, form }) => {
      const t = await form.open(language);
      await form.write(WRITTEN);
      await form.send.click();
      await expect(page.getByText(TAKEN)).toBeVisible();
      await form.write({ ...WRITTEN, name: 'A', subject: 'k'.repeat(SUBJECT + 1) });
      // What stands beside a field as it gets the focus is what a screen reader says of it.
      await page.evaluate(() => {
        window.read = [];
        document.addEventListener('focusin', ({ target }) => {
          const by = (target.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '');
          window.read.push(`${target.getAttribute('aria-invalid')} ${by.join(' ').trim()}`);
        });
      });
      await form.send.click();
      await expect(form.field('name')).toBeFocused();
      await expect(page.getByText(TAKEN)).toHaveCount(0);
      await expect(page.getByText(t.validation.subjectMaxLength)).toBeVisible();
      expect((await page.evaluate(() => window.read)).at(-1)).toBe(`true ${t.validation.nameMinLength}`);
      expect(form.mails).toHaveLength(1);
    });
  });
}
