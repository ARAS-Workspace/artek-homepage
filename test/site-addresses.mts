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
 * The addresses of the site.
 *
 * The site is let in from four addresses: its own name, its bare name (the
 * zone sends a visit there on to the first), and the two names its Pages
 * project carries, one for production and one for the preview branch. The
 * worker lets a page at each of them call it, and accepts a challenge solved
 * at each of them, by the whole name and by nothing less. This file calls the
 * worker from every one of the four, and then from names that only resemble
 * them: another scheme, a port, a name under one of them, a name that begins
 * or ends as one of them does.
 *
 * The bare name and the two Pages names are written out here, as the site's
 * own name is in the first section of contract.mts: this is the suite that
 * says they are let in.
 *
 * It runs the way every suite here does (see harness.mts).
 *
 * Usage:
 *   npm test -- test/site-addresses.mts
 */

import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, test } from 'vitest';

import {
  ALLOWED_ORIGIN,
  CHAT,
  DATABASE,
  SITE_HOSTNAME,
  allowOrigin,
  call,
  expect,
  header,
  openSession,
  refused,
  same,
  upstream,
} from './harness.mts';
import type { Called } from './harness.mts';

/** The site's bare name, the Pages project's own address, and the address of its preview branch. */
const BARE_HOSTNAME = 'artek.tc';
const PAGES_HOSTNAME = 'artek.pages.dev';
const PREVIEW_HOSTNAME = `preview.${PAGES_HOSTNAME}`;
const BARE_ORIGIN = `https://${BARE_HOSTNAME}`;
const PAGES_ORIGIN = `https://${PAGES_HOSTNAME}`;
const PREVIEW_ORIGIN = `https://${PREVIEW_HOSTNAME}`;

/** Every address the site is let in from. */
const ORIGINS = [ALLOWED_ORIGIN, BARE_ORIGIN, PAGES_ORIGIN, PREVIEW_ORIGIN];
const HOSTNAMES = [SITE_HOSTNAME, BARE_HOSTNAME, PAGES_HOSTNAME, PREVIEW_HOSTNAME];

/** Names that resemble an address of the site and are none of them. */
const RESEMBLING_HOSTNAMES = [
  `other.${PAGES_HOSTNAME}`,
  `further.${PREVIEW_HOSTNAME}`,
  `${PAGES_HOSTNAME}.example.com`,
  `fake-${PAGES_HOSTNAME}`,
  'pages.dev',
  `sub.${BARE_HOSTNAME}`,
  `${BARE_HOSTNAME}.example.com`,
  `sub.${SITE_HOSTNAME}`,
];

/** The same names as origins, and the Pages address under another scheme and with a port. */
const RESEMBLING_ORIGINS = [
  ...RESEMBLING_HOSTNAMES.map((hostname) => `https://${hostname}`),
  `http://${PAGES_HOSTNAME}`,
  `${PAGES_ORIGIN}:8443`,
];

const tokenOf = (r: Called) => (JSON.parse(r.text) as { token?: unknown }).token;

beforeAll(async () => {
  await applyD1Migrations(DATABASE, env.TEST_MIGRATIONS);
});

// A call to an address the harness does not answer was refused where it was
// made. Here it also fails the run, whatever the tests made of it.
afterAll(() => {
  expect(upstream.strays.length === 0, `the worker called out: ${upstream.strays.join(', ')}`);
});

describe('1. The origins — each address is let in by its whole name', () => {
  test('preflight from each address of the site is allowed, and names that address', async () => {
    for (const origin of ORIGINS) {
      const r = await call(CHAT, { method: 'OPTIONS', origin });
      same(r.status, 204, `status for ${origin}`);
      same(allowOrigin(r), origin, `Allow-Origin for ${origin}`);
      same(header(r, 'vary'), 'Origin', `Vary for ${origin}`);
    }
  });

  test('a refusal carries the allowance to each address, so its page can read it', async () => {
    for (const origin of ORIGINS) {
      const r = await call(CHAT, { origin, body: '{}' });
      refused(r, 401, 'SESSION_INVALID');
      same(allowOrigin(r), origin, `Allow-Origin for ${origin}`);
    }
  });

  test('a name that only resembles an address of the site is not let in', async () => {
    for (const origin of RESEMBLING_ORIGINS) {
      const r = await call(CHAT, { method: 'OPTIONS', origin });
      same(r.status, 204, `status for ${origin}`);
      same(allowOrigin(r), '', `Allow-Origin for ${origin}`);
    }
  });
});

describe('2. Turnstile — a challenge solved at each address', () => {
  test('a challenge solved at each address of the site opens a session', async () => {
    for (const hostname of HOSTNAMES) {
      const r = await openSession({ success: true, hostname });
      same(r.status, 200, `status for ${hostname}`);
      const token = tokenOf(r);
      expect(typeof token === 'string' && token !== '', `no token for ${hostname}`);
    }
  });

  test('a challenge solved under a name that only resembles one is 403', async () => {
    for (const hostname of RESEMBLING_HOSTNAMES) {
      const r = await openSession({ success: true, hostname });
      expect(r.status === 403 && r.json?.error?.type === 'TURNSTILE_FAILED', `${hostname}: ${r.status}`);
    }
  });
});
