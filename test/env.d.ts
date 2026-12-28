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

import type { D1Migration } from 'cloudflare:test';

import type { Env as WorkerEnv } from '../src/types';

/**
 * `env` from "cloudflare:workers", as the tests see it: the worker's own
 * bindings, the migrations vitest.config.mts hands over for the suite to
 * apply, and what wrangler.jsonc declares: the rate limiters, the crons, the
 * variables and the settings of the deployed worker.
 */
declare global {
	namespace Cloudflare {
		interface Env extends WorkerEnv {
			TEST_MIGRATIONS: D1Migration[];
			/** wrangler.jsonc's `ratelimits`, as JSON (vitest.config.mts). */
			TEST_WRANGLER_RATELIMITS: string;
			/** wrangler.jsonc's `triggers.crons`, as JSON (vitest.config.mts). */
			TEST_WRANGLER_CRONS: string;
			/** wrangler.jsonc's `vars`, as JSON (vitest.config.mts). */
			TEST_WRANGLER_VARS: string;
			/** The settings of the deployed worker, as JSON (vitest.config.mts). */
			TEST_WRANGLER_DEPLOYED: string;
		}
	}
}

export {};
