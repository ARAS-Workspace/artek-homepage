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

import { overviewOf } from './_shared/statistics.ts';

interface OverviewCard { title: string; link: string }
interface OverviewTexts { active: string; personnel: string; ongoingProjects: string; rd: OverviewCard; design: OverviewCard }

/** The two cards: each kind of centre with its count and the way to its page. */
export const CentersOverview: RuleFn = (_props, _node, context) => {
  const { kinds, t } = overviewOf<OverviewTexts>(context, 'CentersOverview');
  return kinds
    .map(({ kind, data }) => `- [${t[kind].title}](/services/consultancy/statistics/${kind === 'rd' ? 'rd' : 'design'}-centers): ${data.centers.length} (${t.active.replace('{date}', data.asOf)})`)
    .join('\n');
};
