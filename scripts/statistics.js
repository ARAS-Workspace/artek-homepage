#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * The data of the statistics pages of the R&D and design centres.
 *
 * Each kind of centre has one file in src/pages/services/consultancy/centers/
 * statistics/_shared/data: the date the figures are of, the headline figures
 * the Ministry publishes in its PDF, and the list of the centres. The pages
 * count the provinces and the sectors from the list. sectors.json beside them
 * puts each sector in a group, with its English name and the group's colour.
 *
 *   npm run statistics -- rd ~/Downloads/arge.json       take the Ministry's list of R&D centres
 *   npm run statistics -- design ~/Downloads/design.json take the list of design centres
 *   npm run statistics -- --check                        check both files
 *
 * Taking a list writes the name, the province and the sector of each centre,
 * and nothing else the Ministry's file holds (addresses, telephone numbers,
 * e-mail addresses). The date and the headline figures are written by hand
 * from the PDF, as the Ministry publishes them. A check follows every list
 * it takes: a province the map does not know, a sector no group holds or a
 * figure that is missing is named, and the run ends with 1.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'src/pages/services/consultancy/centers/statistics/_shared/data');
const MAP = path.join(ROOT, 'public/data/geoData.topojson');
const KINDS = { rd: 'rd-centers.json', design: 'design-centers.json' };

const read = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const sectors = read(path.join(DATA, 'sectors.json'));

/** A data file as it is written: the figures as they stand, each centre on a line of its own. */
function write(file, { asOf, summary, centers }) {
  const lines = centers
    .map(
      ({ name, city, sector }) =>
        `    { "name": ${JSON.stringify(name)}, "city": ${JSON.stringify(city)}, "sector": ${JSON.stringify(sector)} }`
    )
    .join(',\n');
  const head = JSON.stringify({ asOf, summary }, null, 2).replace(/\n}$/, '');
  writeFileSync(file, `${head},\n  "centers": [\n${lines}\n  ]\n}\n`);
}

/** The Ministry's list as the pages' list: a name, a province and a sector, in the order of the names. */
function take(kind, list) {
  const file = path.join(DATA, KINDS[kind]);
  const data = read(file);
  const clean = (text) =>
    String(text ?? '')
      .replace(/\s+/g, ' ')
      .trim();
  const centers = read(list)
    .map((row) => ({
      name: clean(row.Isim),
      city: clean(row.Il),
      sector: sectors.renamed[clean(row.Sektor)] ?? clean(row.Sektor),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  write(file, { ...data, centers });
  console.log(`[statistics] ${KINDS[kind]}: ${centers.length} centres from ${list}`);
}

/** What a data file holds that the pages could not draw, or lacks. */
function problems(kind) {
  const { asOf, summary, centers } = read(path.join(DATA, KINDS[kind]));
  const provinces = new Set(
    read(MAP).objects.countries.geometries.map((province) => province.properties.NAME)
  );
  const grouped = new Set(sectors.groups.flatMap((group) => Object.keys(group.sectors)));
  const found = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf ?? '')) found.push(`asOf is not a date: ${asOf}`);
  const figures = [
    summary?.totalPersonnel,
    summary?.foreignPartnership,
    ...Object.values(summary?.educationLevel ?? {}),
    ...Object.values(summary?.projects ?? {}),
    ...Object.values(summary?.patents ?? {}),
  ];
  if (figures.length !== 10 || !figures.every((figure) => Number.isInteger(figure) && figure >= 0))
    found.push('the summary does not hold its ten whole figures');
  if (!Array.isArray(centers) || centers.length === 0) return [...found, 'there are no centres'];
  const unnamed = centers.filter((centre) => !centre.name).length;
  if (unnamed) found.push(`${unnamed} centres have no name`);
  for (const city of new Set(centers.map((centre) => centre.city)))
    if (!provinces.has(city)) found.push(`the map has no province ${city}`);
  for (const sector of new Set(centers.map((centre) => centre.sector)))
    if (!grouped.has(sector)) found.push(`no group in sectors.json holds the sector ${sector}`);
  return found;
}

const [kind, list] = process.argv.slice(2);
if (kind !== '--check') {
  if (!KINDS[kind] || !list) {
    console.error("Usage: npm run statistics -- <rd|design> <the Ministry's list.json> | --check");
    process.exit(1);
  }
  take(kind, list);
}
let failed = false;
for (const each of Object.keys(KINDS)) {
  const found = problems(each);
  failed ||= found.length > 0;
  console.log(
    found.length
      ? `[statistics] ✗ ${KINDS[each]}\n${found.map((line) => `    ${line}`).join('\n')}`
      : `[statistics] ✓ ${KINDS[each]}`
  );
}
process.exit(failed ? 1 : 0);
