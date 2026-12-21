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

import { corsHeaders } from '../cors';
import type { Env, ErrorBody, SuccessBody } from '../types';

/**
 * JSON responses in the shape the site's ContactForm reads: `{ success,
 * message }` when the form was sent, `{ error }` otherwise. Every response
 * carries the CORS headers, so a refusal reaches the form as readable JSON
 * rather than as a network error.
 * @example return jsonResponse(request, env, { error: t.errors.internalServerError }, 500);
 */
export function jsonResponse(
	request: Request,
	env: Env,
	body: SuccessBody | ErrorBody,
	status: number,
	headers: Record<string, string> = {},
): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
			...corsHeaders(request, env),
			...headers,
		},
	});
}
