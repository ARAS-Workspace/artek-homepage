// SPDX-License-Identifier: AGPL-3.0-or-later
/*
 * Copyright (C) 2026 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of emrearas.com.
 *
 * emrearas.com is free software: you can redistribute it and/or modify it
 * under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at your
 * option) any later version. See <https://www.gnu.org/licenses/>.
 */


/**
 * Where a turn came from.
 *
 * Every answered turn is recorded with the address it came from, the id
 * Cloudflare gave the request, and what Cloudflare said of the address when
 * the turn arrived: the data centre that took the request, the network the
 * address belongs to and the place Cloudflare puts it at. The address and the
 * id are headers Cloudflare sets, the rest is `request.cf`. This file is about
 * that part of the record: what is written when all of it arrives, what is
 * written when some of it or none of it does, and which columns a row has.
 *
 * It runs the way every suite here does (see harness.mts). Nothing in it is a
 * real address. The two addresses and the network number are from the ranges
 * kept for documentation, and the place is the example Cloudflare's own
 * documentation gives.
 *
 * Usage:
 *   npm test -- test/visitor-origin.mts
 */

import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, test } from 'vitest';

import {
  ANSWERED,
  DATABASE,
  WITH_GATEWAY,
  ask,
  expect,
  readBlocks,
  same,
  seen,
  turn,
  upstream,
  user,
} from './harness.mts';
import type { Block } from './harness.mts';

beforeAll(async () => {
  await applyD1Migrations(DATABASE, env.TEST_MIGRATIONS);
});

// A call to an address the harness does not answer was refused where it was
// made. Here it also fails the run, whatever the tests made of it.
afterAll(() => {
  expect(upstream.strays.length === 0, `the worker called out: ${upstream.strays.join(', ')}`);
});

/** A visitor's address and the id of their request, as Cloudflare's headers carry them. */
const ADDRESS = '203.0.113.7';
const RAY = '8f2c1d3e4a5b6c7d-DFW';

/** What Cloudflare attaches to a request (`request.cf`), in its own names and types. */
const ATTACHED = {
  colo: 'DFW',
  asn: 64500,
  asOrganization: 'Example Net',
  country: 'US',
  region: 'Texas',
  regionCode: 'TX',
  city: 'Austin',
  postalCode: '78701',
  latitude: '30.27130',
  longitude: '-97.74260',
  timezone: 'America/Chicago',
  continent: 'NA',
};

/** The columns of a row that say what was asked and answered, and how. */
const TURN = [
  'id', 'chain_id', 'block_hash', 'prev_hash', 'block_index', 'context_hash', 'user_message',
  'assistant_response', 'locale', 'model', 'tokens_in', 'tokens_out', 'latency_ms', 'created_at',
] as const;

/** The columns of a row that say where the turn came from. */
const ORIGIN = [
  'ip', 'cf_ray', 'cf_colo', 'cf_asn', 'cf_as_organization', 'cf_country', 'cf_region', 'cf_region_code',
  'cf_city', 'cf_postal_code', 'cf_latitude', 'cf_longitude', 'cf_timezone', 'cf_continent',
] as const;

type Origin = Partial<Record<(typeof ORIGIN)[number], string | number>>;

/** What a request carries besides the turn itself. */
interface Carried {
  headers?: Record<string, string>;
  cf?: Record<string, unknown>;
}

/** One turn from a request that carries `carried`, answered, and the row it left. */
async function recorded(what: string, carried: Carried): Promise<Block> {
  const question = ask(what);
  const r = await turn([user(question)], { bindings: WITH_GATEWAY, ...carried });
  expect(ANSWERED.test(r.names), `${what}: ${seen(r)}`);
  const row = (await readBlocks()).find((block) => block.user_message === question);
  expect(row !== undefined, `${what}: the turn left no row`);
  return row;
}

/** The origin columns of a row, and the same columns as a test expects them: empty unless named. */
const inOrder = (value: (column: (typeof ORIGIN)[number]) => string | number | null) =>
  JSON.stringify(Object.fromEntries(ORIGIN.map((column) => [column, value(column)])));
const originOf = (row: Block) => inOrder((column) => row[column]);
const origin = (named: Origin) => inOrder((column) => named[column] ?? null);

describe('1. What arrives is written — the address, the id, and what Cloudflare said', () => {
  test('a turn is recorded with the address it came from and what Cloudflare said of it', async () => {
    const headers = { 'CF-Connecting-IP': ADDRESS, 'CF-Ray': RAY };
    const row = await recorded('Nereden', { headers, cf: ATTACHED });
    const expected = origin({
      ip: ADDRESS,
      cf_ray: RAY,
      cf_colo: 'DFW',
      cf_asn: 64500,
      cf_as_organization: 'Example Net',
      cf_country: 'US',
      cf_region: 'Texas',
      cf_region_code: 'TX',
      cf_city: 'Austin',
      cf_postal_code: '78701',
      // The two coordinates arrive as text and are kept as numbers.
      cf_latitude: 30.2713,
      cf_longitude: -97.7426,
      cf_timezone: 'America/Chicago',
      cf_continent: 'NA',
    });
    same(originOf(row), expected, 'origin');
  });
});

describe('2. What does not arrive stays empty — and the turn is recorded all the same', () => {
  test('an address with nothing from Cloudflare beside it is recorded as the address alone', async () => {
    const row = await recorded('Yalnız adres', { headers: { 'CF-Connecting-IP': '2001:db8::7' } });
    same(originOf(row), origin({ ip: '2001:db8::7' }), 'origin');
  });

  test('a request that carries none of it is recorded with every origin column empty', async () => {
    const row = await recorded('Hiçbiri', {});
    same(originOf(row), origin({}), 'origin');
  });

  test('what is missing or of another shape is left empty, and the rest is kept', async () => {
    // No city, a network number sent as text, a country that is a number, a
    // region that is empty, a latitude that is not one and a longitude that
    // is blank.
    const cf = {
      colo: 'DFW',
      asn: '64500',
      asOrganization: 'Example Net',
      country: 44,
      region: '',
      regionCode: 'TX',
      postalCode: '78701',
      latitude: 'north',
      longitude: ' ',
      timezone: 'America/Chicago',
      continent: 'NA',
    };
    const row = await recorded('Eksik', { headers: { 'CF-Connecting-IP': ADDRESS }, cf });
    const expected = origin({
      ip: ADDRESS,
      cf_colo: 'DFW',
      cf_as_organization: 'Example Net',
      cf_region_code: 'TX',
      cf_postal_code: '78701',
      cf_timezone: 'America/Chicago',
      cf_continent: 'NA',
    });
    same(originOf(row), expected, 'origin');
  });
});

describe('3. The row — these columns and no others', () => {
  // The site tells its visitors what is kept of a turn. A column added to the
  // table, or dropped from it, fails here first, so that what the site says is
  // looked at with it.
  test('a row holds the columns of the turn and of its origin, and nothing else', async () => {
    const row = await recorded('Sütunlar', {});
    same(Object.keys(row).sort().join(), [...TURN, ...ORIGIN].sort().join(), 'columns');
  });
});
