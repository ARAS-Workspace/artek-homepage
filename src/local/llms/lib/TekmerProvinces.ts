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

import { guideOf } from './_shared/guide.ts';
import { table } from './_shared/statistics.ts';
import { tekmerOf } from './_shared/tekmer.ts';

/** The provinces with how many centres each has, the day of KOSGEB's list and its source. */
export const TekmerProvinces: RuleFn = (_props, _node, context) => {
  const { provinces, texts, dayIn } = tekmerOf(context);
  const { numbers } = guideOf(context);
  const { headers } = texts<{ headers: Record<'province' | 'centers' | 'updated' | 'source', string> }>('TekmerProvinces');
  return table(
    [headers.province, headers.centers, headers.updated, headers.source],
    provinces.map(({ name, centers, updated, source }) => [name, centers.length, dayIn(updated), numbers(source)])
  );
};
