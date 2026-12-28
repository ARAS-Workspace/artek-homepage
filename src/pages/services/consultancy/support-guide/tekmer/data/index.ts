// SPDX-License-Identifier: AGPL-3.0-or-later
import type { Locale } from '@shared/i18n';
import file from './centers.json';

/**
 * The technology centres (TEKMER) as KOSGEB lists them, read at build time.
 *
 * centers.json holds the day KOSGEB's pages were read and the provinces it has
 * a page for. A province has its name on the map, the id of KOSGEB's page in
 * sources.json, the day that page says it was updated, and its centres by name
 * and web address. Every number the page draws is counted here from the list.
 * The file is written by scripts/tekmer.js, which also checks it.
 */

/** A centre: its name as KOSGEB writes it, and its web address where KOSGEB gives one. */
export interface Center {
  name: string;
  web: string | null;
}

export interface Province {
  name: string;
  source: string;
  updated: string;
  centers: Center[];
}

/** The provinces, in the order of their names. */
export const PROVINCES: Province[] = file.provinces;

/** The centres with the province of each, in the order of their names. */
export const CENTERS = PROVINCES.flatMap(({ name: city, centers }) => centers.map((center) => ({ ...center, city }))).sort((a, b) => a.name.localeCompare(b.name, 'tr'));

/** How many centres each province has. */
export const BY_PROVINCE = PROVINCES.map(({ name, centers }) => ({ name, value: centers.length }));

/** A day of the file (YYYY-MM-DD), as the page writes it. */
export const dayIn = (day: string, locale: Locale): string => new Date(day).toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'UTC' });

/** The day KOSGEB's pages were read. */
export const READ = file.read;
