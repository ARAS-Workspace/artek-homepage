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

import { CONFIG } from '../config';
import { logWarn } from '../utils/logging';
import type { Locale } from '../translations';
import type { Env } from '../types';

/**
 * llms-full context source.
 *
 * Fetched fresh per message with `cache: 'no-store'` (the site also serves
 * these files with `cache-control: no-cache`), so a deploy is reflected in
 * the very next answer — including mid-session. One retry absorbs a
 * transient failure; a hard failure surfaces to the caller rather than
 * answering from a stale snapshot. There is no bundled copy on purpose:
 * the chat page is served by the same origin, so an unreachable site means
 * the user could not be chatting in the first place.
 */

class LlmsContextError extends Error {}

/**
 * How long one attempt at the site context may take. `getLlmsContext` retries
 * once, so the ceiling a caller actually waits is twice this before the turn is
 * refused.
 */
const FETCH_TIMEOUT_MS = 5_000;

async function fetchOnce(url: string): Promise<string> {
	// Bounded on purpose: this runs before the response has started, so a fetch
	// that hangs holds the whole request open with nothing on screen. Failing
	// fast turns that into the 503 the caller already handles.
	const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
	if (!response.ok) {
		throw new LlmsContextError(`llms fetch failed: ${response.status}`);
	}
	// The site serves the text as markdown. A page under a 200 is something else
	// in its place, a sign-in or a home page a redirect led to, and the model is
	// not to answer from it.
	const type = response.headers.get('Content-Type') ?? '';
	if (type.toLowerCase().includes('html')) {
		throw new LlmsContextError(`llms fetch returned a page, not the text: ${type}`);
	}
	const text = await response.text();
	if (text.trim().length === 0) {
		throw new LlmsContextError('llms fetch returned an empty body');
	}
	return text;
}

/**
 * Where the context for one locale is read from: the whole text of the site,
 * at the address the site serves it under that language. It is an address of
 * the site and not the name of a file in its build, so the site may lay its
 * files out as it likes.
 *
 * LLMS_FULL_BASE_URL, when set, takes the place of the site's address. It
 * lets the worker run against something other than the live site — a preview
 * deployment, or the fixture its contract suite serves. Unset, the address in
 * CONFIG stands. Blank counts as unset, like the gateway settings.
 */
function contextUrl(env: Env, locale: Locale): string {
	const base = (env.LLMS_FULL_BASE_URL ?? '').replace(/\/+$/, '');
	return `${base === '' ? CONFIG.llms.site : base}/${locale}/llms-full.txt`;
}

/**
 * @example const context = await getLlmsContext(env, locale);
 */
export async function getLlmsContext(env: Env, locale: Locale): Promise<string> {
	const url = contextUrl(env, locale);

	try {
		return await fetchOnce(url);
	} catch (error) {
		logWarn('llms_fetch_retry', { locale, message: error instanceof Error ? error.message : String(error) });
		return fetchOnce(url);
	}
}
