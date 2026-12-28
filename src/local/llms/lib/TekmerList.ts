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

import { table } from './_shared/statistics.ts';
import { tekmerOf } from './_shared/tekmer.ts';

/** Every centre: its name, its province and its web address. */
export const TekmerList: RuleFn = (_props, _node, context) => {
  const { centers, texts } = tekmerOf(context);
  const { headers } = texts<{ headers: Record<'name' | 'province' | 'web', string> }>('TekmerList');
  return table([headers.name, headers.province, headers.web], centers.map(({ name, city, web }) => [name, city, web ?? '–']));
};
