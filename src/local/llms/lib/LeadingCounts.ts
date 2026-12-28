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

import { inLanguage, languageOf } from './_shared/language.ts';
import { overviewOf, table } from './_shared/statistics.ts';

/** The five sectors or provinces with the most centres, for each kind, with their share of all its centres. */
export const LeadingCounts: RuleFn = ({ of }, _node, context) => {
  const { kinds, t } = overviewOf<Record<'rd' | 'design', string>>(context, 'LeadingCounts');
  const name = inLanguage({ tr: of === 'sector' ? 'Sektör' : 'İl', en: of === 'sector' ? 'Sector' : 'Province' }, context);
  const centres = inLanguage({ tr: 'Merkez', en: 'Centers' }, context);
  const share = inLanguage({ tr: 'Pay', en: 'Share' }, context);
  return kinds
    .map(({ kind, data, count, sectorName }) => {
      const leading = count(data.centers.map((center) => (of === 'sector' ? center.sector : center.city))).slice(0, 5);
      return `### ${t[kind]}\n\n${table([name, centres, share], leading.map(([given, value]) => [of === 'sector' ? sectorName(given) : given, value, (value / data.centers.length).toLocaleString(languageOf(context), { style: 'percent' })]))}`;
    })
    .join('\n\n');
};
