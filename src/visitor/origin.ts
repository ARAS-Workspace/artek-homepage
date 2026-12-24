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

import type { TurnOrigin } from '../types';

/**
 * Where a turn came from: the visitor's address, the id Cloudflare gave the
 * request, and what Cloudflare said of the address when the turn arrived.
 *
 * The address and the id are headers Cloudflare sets. The rest is
 * `request.cf`, the metadata its network attaches to a request: the data
 * centre that took it, the network the address belongs to, and the place
 * Cloudflare puts the address at. None of it is the visitor's word.
 *
 * Every field may be missing. Cloudflare leaves out what it does not know, and
 * a request that did not come through its network (a test, a local run)
 * carries no `cf` at all. A field is taken when it has the type Cloudflare
 * documents for it and is null otherwise, so the record is written whatever
 * arrived. That matters more than it looks: D1 refuses a value that is
 * undefined, and the row is written after the answer has been streamed, so a
 * refusal there would cost the visitor a turn that is already on screen.
 *
 * @see https://developers.cloudflare.com/workers/runtime-apis/request/#incomingrequestcfproperties
 */

/** A string that says something, or null. */
const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

/** A number, or null. */
const numeric = (value: unknown): number | null => (typeof value === 'number' ? value : null);

/** Decimal text, the way Cloudflare writes a coordinate ("30.27130"). */
const DECIMAL = /^-?\d+(\.\d+)?$/;

/** A coordinate, or null. It arrives as decimal text and the column holds a number. */
const coordinate = (value: unknown): number | null => {
	const written = text(value);
	return written !== null && DECIMAL.test(written) ? Number(written) : null;
};

/**
 * @example const block: ConversationBlock = { ...turn, ...readOrigin(request) };
 */
export function readOrigin(request: Request): TurnOrigin {
	const cf = (request.cf ?? {}) as Record<string, unknown>;
	return {
		ip: text(request.headers.get('CF-Connecting-IP')),
		cf_ray: text(request.headers.get('CF-Ray')),
		cf_colo: text(cf.colo),
		cf_asn: numeric(cf.asn),
		cf_as_organization: text(cf.asOrganization),
		cf_country: text(cf.country),
		cf_region: text(cf.region),
		cf_region_code: text(cf.regionCode),
		cf_city: text(cf.city),
		cf_postal_code: text(cf.postalCode),
		cf_latitude: coordinate(cf.latitude),
		cf_longitude: coordinate(cf.longitude),
		cf_timezone: text(cf.timezone),
		cf_continent: text(cf.continent),
	};
}
