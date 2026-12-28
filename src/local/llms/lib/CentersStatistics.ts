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

interface CenterTexts {
  centersStatistics: {
    activeCenters: string;
    totalPersonnel: Record<'rd' | 'design', string>;
    educationLevel: { title: string; bachelor: string; master: string; doctorate: string };
    projects: { title: string; completed: string; ongoing: string };
    patents: { title: string; total: string; registered: string; applied: string };
    foreignPartnership: Record<'rd' | 'design', string>;
  };
  centerType: Record<'rd' | 'design', string>;
}

/** The headline figures, with the date they are of. */
export const CentersStatistics: RuleFn = (_props, _node, context) => {
  const { kind, data, texts } = statisticsOf(context);
  const { centersStatistics: t, centerType } = texts<CenterTexts>('CentersStatistics');
  const { summary } = data;
  const of = (text: string) => text.replace('{centerType}', centerType[kind]);
  return [
    inLanguage({ tr: `Veriler ${data.asOf} tarihi itibarıyladır.`, en: `The figures are as of ${data.asOf}.` }, context),
    table([inLanguage({ tr: 'Gösterge', en: 'Figure' }, context), inLanguage({ tr: 'Sayı', en: 'Count' }, context)], [
      [of(t.activeCenters), data.centers.length],
      [t.totalPersonnel[kind], summary.totalPersonnel],
      [`${t.educationLevel.title}: ${t.educationLevel.bachelor}`, summary.educationLevel.bachelor],
      [`${t.educationLevel.title}: ${t.educationLevel.master}`, summary.educationLevel.master],
      [`${t.educationLevel.title}: ${t.educationLevel.doctorate}`, summary.educationLevel.doctorate],
      [t.projects.completed, summary.projects.completed],
      [t.projects.ongoing, summary.projects.ongoing],
      [t.patents.total, summary.patents.total],
      [t.patents.registered, summary.patents.registered],
      [t.patents.applied, summary.patents.applied],
      [t.foreignPartnership[kind], summary.foreignPartnership],
    ]),
  ].join('\n\n');
};
