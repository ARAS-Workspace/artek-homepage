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

import { overviewOf, table } from './_shared/statistics.ts';

interface ComparisonTexts { figure: string; rd: string; design: string; figures: Record<string, string> }

/** The headline figures of the two kinds, the rows the page shows. */
export const CentersComparison: RuleFn = (_props, _node, context) => {
  const { kinds, t } = overviewOf<ComparisonTexts>(context, 'CentersComparison');
  const columns = kinds.map(({ data: { centers, summary } }) => ({
    centers: centers.length,
    personnel: summary.totalPersonnel,
    personnelPerCenter: Math.round(summary.totalPersonnel / centers.length),
    ...summary.educationLevel,
    completedProjects: summary.projects.completed,
    ongoingProjects: summary.projects.ongoing,
    registeredPatents: summary.patents.registered,
    appliedPatents: summary.patents.applied,
    foreignPartnership: summary.foreignPartnership,
  }) as Record<string, number>);
  return table([t.figure, t.rd, t.design], Object.entries(t.figures).map(([name, label]) => [label, ...columns.map((column) => column[name])]));
};
