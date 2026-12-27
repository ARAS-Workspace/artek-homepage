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

import { centreCount, statisticsOf, table } from './_shared/statistics.ts';
import type { CountTexts } from './_shared/statistics.ts';

/** The sectors that have centres, the most first. */
export const SectoralDistributionTab2: RuleFn = (_props, _node, context) => {
  const { kind, data, texts, count, sectorName } = statisticsOf(context);
  const own = texts<{ sectoralDistributionDataTable: CountTexts; centerType: Record<'rd' | 'design', string> }>('SectoralDistributionDataTable');
  const t = own.sectoralDistributionDataTable;
  const rows = count(data.centers.map((center) => center.sector)).map(([sector, value]) => [sectorName(sector), value]);
  return table([t.headers.sector, centreCount(t, own.centerType, kind)], rows);
};
