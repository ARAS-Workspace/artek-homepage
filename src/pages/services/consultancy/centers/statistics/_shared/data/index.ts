// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * The data of the two statistics pages, read at build time.
 *
 * Each kind of centre has one file: the date its figures are of, the headline
 * figures and the list of the centres (rd-centers.json, design-centers.json).
 * What the pages draw besides the headline figures is counted here from the
 * list: the centres of each province, of each sector and of each group of
 * sectors. sectors.json gives each sector its group, its English name and the
 * group's colour. The files are written by scripts/statistics.js, which also
 * checks them.
 */
import type { Locale } from '@shared/i18n';

import design from './design-centers.json';
import rd from './rd-centers.json';
import sectors from './sectors.json';

export type CenterType = 'rd' | 'design';

export interface Center {
  name: string;
  city: string;
  sector: string;
}

export type Summary = (typeof rd)['summary'] & { totalCenters: number };

/** A province, a sector or a group, and how many centres it holds. */
export interface Count {
  name: string;
  value: number;
}

export interface SectorCount extends Count {
  group: string;
}

/** A group of sectors as the treemap draws it: its sectors are its leaves. */
export interface SectorGroup {
  name: string;
  color: string;
  children: Array<Count & { showLabel: boolean }>;
}

const DATA = { rd, design } satisfies Record<CenterType, unknown>;

interface Group {
  name: Record<Locale, string>;
  color: string;
  sectors: Record<string, string>;
}

// Each group names other sectors, so the file reads as a union of shapes: it is
// taken as the shape all of them share.
const GROUPS = sectors.groups as unknown as Group[];
const GROUP_OF = new Map(
  GROUPS.flatMap((group) => Object.keys(group.sectors).map((sector) => [sector, group]))
);

/**
 * A leaf of the treemap carries its name when it holds at least this share
 * of the centres: a smaller one is drawn too small for it.
 */
const LABELLED = 0.015;

/** The order of a count: the largest first, a tie by the name. */
const largestFirst = (a: Count, b: Count): number =>
  b.value - a.value || a.name.localeCompare(b.name, 'tr');

function count(names: string[]): Count[] {
  const counted = new Map<string, number>();
  for (const name of names) counted.set(name, (counted.get(name) ?? 0) + 1);
  return [...counted].map(([name, value]) => ({ name, value })).sort(largestFirst);
}

/** The name of a sector in a language: the Turkish one is the Ministry's. */
export const sectorName = (sector: string, locale: Locale): string =>
  locale === 'tr' ? sector : (GROUP_OF.get(sector)?.sectors[sector] ?? sector);

/** The date the figures and the list are of, as YYYY-MM-DD. */
export const asOf = (type: CenterType): string => DATA[type].asOf;

export const summaryOf = (type: CenterType): Summary => ({
  totalCenters: DATA[type].centers.length,
  ...DATA[type].summary,
});

/** The centres, with the sector named in the language. */
export const centersOf = (type: CenterType, locale: Locale): Center[] =>
  DATA[type].centers.map((center) => ({ ...center, sector: sectorName(center.sector, locale) }));

/** The provinces that have centres, the most first. */
export const byProvince = (type: CenterType): Count[] =>
  count(DATA[type].centers.map((center) => center.city));

/** The sectors that have centres, the most first, each with its group. */
export const bySector = (type: CenterType, locale: Locale): SectorCount[] =>
  count(DATA[type].centers.map((center) => center.sector)).map(({ name, value }) => ({
    name: sectorName(name, locale),
    value,
    group: GROUP_OF.get(name)?.name[locale] ?? '',
  }));

/** The groups that have centres, in the order of sectors.json, each with its sectors. */
export function sectorTree(type: CenterType, locale: Locale): SectorGroup[] {
  const total = DATA[type].centers.length;
  const counted = count(DATA[type].centers.map((center) => center.sector));
  return GROUPS.map((group) => ({
    name: group.name[locale],
    color: group.color,
    children: counted
      .filter(({ name }) => name in group.sectors)
      .map(({ name, value }) => ({
        name: sectorName(name, locale),
        value,
        showLabel: value / total >= LABELLED,
      })),
  })).filter((group) => group.children.length > 0);
}

/** The colour of each group, by its name in the language. */
export const groupColors = (locale: Locale): Record<string, string> =>
  Object.fromEntries(GROUPS.map((group) => [group.name[locale], group.color]));
