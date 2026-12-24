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
 * Today's date, as the model is told it (decision K16).
 *
 * The site's pages give dates, deadlines and call periods "as of" a day, and
 * the agent says whether such a date has passed, is near or is ahead. For that
 * it is told today: the date in Türkiye (CONFIG.claude.timeZone), written as
 * the K7 measurement sent it, "Today's date is 24 December 2026 (2026-12-24).".
 * It goes in a system message after the conversation, not in the
 * instructions, so the cached prefix is the same all day.
 */

import { CONFIG } from '../config';

/** The named parts of `now` in the configured time zone. */
const parts = (now: Date, options: Intl.DateTimeFormatOptions): Record<string, string> =>
	Object.fromEntries(
		new Intl.DateTimeFormat('en-GB', { ...options, timeZone: CONFIG.claude.timeZone })
			.formatToParts(now)
			.map((part) => [part.type, part.value]),
	);

/**
 * @example messages.push({ role: 'system', content: dateMessage() });
 */
export function dateMessage(now: Date = new Date()): string {
	const named = parts(now, { day: 'numeric', month: 'long', year: 'numeric' });
	const digits = parts(now, { day: '2-digit', month: '2-digit', year: 'numeric' });
	return `Today's date is ${named.day} ${named.month} ${named.year} (${digits.year}-${digits.month}-${digits.day}).`;
}
