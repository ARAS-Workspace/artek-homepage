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
 * The deployed worker of the contact form, asked from outside
 * (tools/scripts/lib/worker-questions.js).
 *
 * No mail is sent: every form here is turned down, for its fields or for a
 * token that is made up. If one ever came through, the security check would
 * be open to everyone, and the mail would say so itself.
 *
 * What it does not see: whether Resend takes a mail, and whether the secret of
 * the security check is still good. A bad one turns the token down as well.
 *
 * Usage:
 *   npm run test:mail-worker -- https://mail-worker.example.com
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSite } from '../tools/scripts/lib/site.js';
import { askWorker, inItsLanguage } from '../tools/scripts/lib/worker-questions.js';

const SITE = readSite(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));

const [worker] = process.argv.slice(2);
if (!/^https?:\/\//.test(worker ?? '')) {
  console.error('[test-mail-worker] the address of the worker is not given');
  process.exit(2);
}

const json = { 'content-type': 'application/json' };
/** A form that lacks nothing but a token of the security check. */
const form = (/** @type {string} */ locale) => ({
  name: 'The daily check of the site',
  email: 'daily-check@example.com',
  phone: '0',
  company: 'example.com',
  subject: 'The security check let a made-up token through',
  message: 'This form carries a made-up token. If you read it, the mail worker does not hold forms to the security check.',
  turnstileToken: 'made-up',
  locale,
});
const [fields, token] = [inItsLanguage(), inItsLanguage()];

process.exit(
  await askWorker({ name: 'test-mail-worker', worker, site: new URL(SITE.url).origin }, [
    ...SITE.locales.flatMap((language) => [
      { what: `an empty form is turned down, in ${language}`, headers: json, body: JSON.stringify({ locale: language }), status: 400, says: (/** @type {any} */ { error }) => fields(language, error) },
      { what: `a made-up token is turned down, in ${language}`, headers: json, body: JSON.stringify(form(language)), status: 403, says: (/** @type {any} */ { error }) => token(language, error) },
    ]),
    {
      what: 'an address that carries a name is no address',
      headers: json,
      body: JSON.stringify({ ...form(SITE.defaultLocale), email: 'A prize at example.net<daily-check@example.com>' }),
      status: 400,
    },
    { what: 'a form that is no JSON is turned down', headers: { 'content-type': 'text/plain' }, body: 'x', status: 400 },
    { what: 'a browser may send from the site', method: 'OPTIONS', headers: { 'access-control-request-method': 'POST' }, status: 204 },
    { what: 'and from no other', method: 'OPTIONS', from: 'https://example.com', headers: { 'access-control-request-method': 'POST' }, status: 204, closed: true },
    { what: 'a form is sent, not looked up', method: 'GET', status: 405 },
  ])
);
