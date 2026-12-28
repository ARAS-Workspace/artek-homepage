// SPDX-License-Identifier: AGPL-3.0-or-later
/*
 * Copyright (C) 2026 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of ARTEK Homepage.
 *
 * ARTEK Homepage is free software: you can redistribute it and/or modify it
 * under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at your
 * option) any later version. See <https://www.gnu.org/licenses/>.
 */

import type { RuleFn } from '@tools/agentic-data-builder/lib/types.js';

import { tekmerOf } from './_shared/tekmer.ts';

/** How many centres KOSGEB lists, in how many provinces, and the day that was read. */
export const TekmerCount: RuleFn = (_props, _node, context) => {
  const { day, provinces, centers, texts, dayIn } = tekmerOf(context);
  return texts<{ count: string }>('TekmerCount')
    .count.replace('{day}', dayIn(day))
    .replace('{provinces}', String(provinces.length))
    .replace('{centers}', String(centers.length));
};
