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

import type { Env as WorkerEnv } from '../src/types';

/**
 * `env` from "cloudflare:workers", as the tests see it: the worker's own
 * bindings, and what vitest.config.mts reads for the suites out of the files
 * around the worker.
 */
declare global {
	namespace Cloudflare {
		interface Env extends WorkerEnv {
			/** What wrangler.jsonc says of the deployed worker, as JSON. */
			TEST_WRANGLER: string;
			/** Each file that says how long the queue holds a message, with the seconds it says, as JSON. */
			TEST_QUEUE_TIMES: string;
		}
	}
}

export {};
