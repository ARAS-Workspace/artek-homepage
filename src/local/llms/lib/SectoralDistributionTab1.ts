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

import { inLanguage } from './_shared/language.ts';
import { statisticsOf, table } from './_shared/statistics.ts';

/** The treemap draws the sectors in their groups: the groups, with the centres and the sectors of each. */
export const SectoralDistributionTab1: RuleFn = (_props, _node, context) => {
  const { locale, data, groups, groupOf, sectorName, count } = statisticsOf(context);
  const rows = groups
    .map((group) => {
      const sectors = count(data.centers.filter((center) => groupOf(center.sector) === group).map((center) => center.sector));
      return [group.name[locale], sectors.reduce((sum, [, value]) => sum + value, 0), sectors.map(([sector]) => sectorName(sector)).join(', ')] as const;
    })
    .filter(([, value]) => value > 0);
  return [
    inLanguage({
      tr: '> [SectoralDistribution] Sektörlerin gruplarıyla ağaç grafiği. Sektörlerin sayıları bir sonraki sekmenin tablosunda.',
      en: '> [SectoralDistribution] Treemap of the sectors in their groups. The counts of the sectors are in the table of the next tab.',
    }, context),
    table(inLanguage({ tr: ['Sektör grubu', 'Merkez', 'Sektörler'], en: ['Sector group', 'Centres', 'Sectors'] }, context), rows.map((row) => [...row])),
  ].join('\n\n');
};
