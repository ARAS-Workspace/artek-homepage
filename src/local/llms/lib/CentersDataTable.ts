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

import { statisticsOf, table } from './_shared/statistics.ts';

/** Every centre: its name, its province and its sector. */
export const CentersDataTable: RuleFn = (_props, _node, context) => {
  const { data, texts, sectorName } = statisticsOf(context);
  const { headers } = texts<{ centersDataTable: { headers: Record<'companyName' | 'city' | 'sector', string> } }>('CentersDataTable').centersDataTable;
  return table([headers.companyName, headers.city, headers.sector], data.centers.map((center) => [center.name, center.city, sectorName(center.sector)]));
};
