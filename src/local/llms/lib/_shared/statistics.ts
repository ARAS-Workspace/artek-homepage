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

import path from 'node:path';

import type { RuleContext } from '@tools/agentic-data-builder/lib/types.js';

import { languageOf } from './language.ts';
import { read } from './read.ts';

/**
 * The statistics pages draw their figures from the data beside them (the
 * pages' own _shared/data: one file for each kind of centre, sectors.json
 * for the groups). The text carries the figures themselves, under the labels
 * the page shows: each component's own lang file. The kind of the centres is
 * the name of the page's folder. A figure is written without separators, so
 * it reads the same in both languages.
 */
interface Statistics {
  asOf: string;
  summary: {
    totalPersonnel: number;
    educationLevel: { bachelor: number; master: number; doctorate: number };
    projects: { completed: number; ongoing: number };
    patents: { total: number; registered: number; applied: number };
    foreignPartnership: number;
  };
  centers: { name: string; city: string; sector: string }[];
}
interface Sectors {
  groups: { name: { tr: string; en: string }; sectors: Record<string, string> }[];
}

/**
 * The data of a kind of centre, the page's own unless another is named, the
 * groups of sectors, and a reader of the components' texts.
 */
export function statisticsOf(context: RuleContext, folder = path.basename(context.sourceDir ?? '')) {
  if (!context.sourceDir) throw new Error('statistics: the rule is given no page folder');
  const shared = path.resolve(context.sourceDir, '../_shared');
  const locale = languageOf(context);
  const kind: 'rd' | 'design' = folder === 'design-centers' ? 'design' : 'rd';
  const data = read<Statistics>(path.join(shared, 'data', `${folder}.json`));
  const groups = read<Sectors>(path.join(shared, 'data', 'sectors.json')).groups;
  const texts = <Texts,>(component: string): Texts => read<Texts>(path.join(shared, 'components', component, `lang.${context.locale}.json`));
  const groupOf = (sector: string) => groups.find((group) => sector in group.sectors);
  const sectorName = (sector: string) => (locale === 'en' ? (groupOf(sector)?.sectors[sector] ?? sector) : sector);
  /** How many centres each name stands for, the most first. */
  const count = (names: string[]) => {
    const counted = new Map<string, number>();
    for (const name of names) counted.set(name, (counted.get(name) ?? 0) + 1);
    return [...counted].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr'));
  };
  return { kind, locale, data, groups, texts, groupOf, sectorName, count };
}

export const table = (head: string[], rows: (string | number)[][]): string =>
  [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((row) => `| ${row.join(' | ')} |`)].join('\n');

export interface CountTexts {
  headers: Record<string, string>;
}
export const centreCount = (texts: CountTexts, centerType: Record<'rd' | 'design', string>, kind: 'rd' | 'design') =>
  texts.headers.centerCount.replace('{centerType}', centerType[kind]);

/** The two kinds of centre and a component's texts, for the overview: its components stand in the page's own folder. */
export function overviewOf<Texts>(context: RuleContext, component: string) {
  const kinds = [statisticsOf(context, 'rd-centers'), statisticsOf(context, 'design-centers')];
  const t = read<Texts>(path.join(context.sourceDir ?? '', 'components', component, `lang.${context.locale}.json`));
  return { kinds, t };
}
