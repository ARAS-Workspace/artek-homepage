#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * The list of the technology centres (TEKMER) of the support guide.
 *
 * KOSGEB has a page for each province with a TEKMER. The list the guide draws
 * its map, its tables and its numbers from is
 * src/pages/services/consultancy/support-guide/tekmer/data/centers.json.
 *
 *   npm run tekmer              read KOSGEB's pages and write the list
 *   npm run tekmer -- --check   check the list as it stands, without the network
 *
 * A read takes the name and the web address of each centre, and nothing else
 * the pages hold (addresses, telephone numbers). It writes the day each page
 * says it was updated into the list and into the titles of the sources
 * (sources.json). A province the map of KOSGEB leads to and the list does not
 * know is named, and the run ends with 1: it is given its line in the list and
 * its source by hand, and the next read fills it.
 *
 * Where the address KOSGEB gives leads to no page of the centre, the list has
 * the centre's home page (MOVED). An address KOSGEB does not give any more is
 * named at the end of a read: its line can go.
 *
 * A check follows every read: a province the map of the site does not know, a
 * source that is missing or says another day, a centre without a name or
 * listed twice, a web address that is none or that leads to no page.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GUIDE = path.join(ROOT, 'src/pages/services/consultancy/support-guide');
const LIST = path.join(GUIDE, 'tekmer/data/centers.json');
const SOURCES = path.join(GUIDE, '_shared/data/sources.json');
const MAP = path.join(ROOT, 'public/data/geoData.topojson');
/** KOSGEB's page with the map that leads to the lists of the provinces, by its id in sources.json. */
const OVERVIEW = 'kosgeb-tekmer-list';
/** The addresses KOSGEB gives that lead to no page, and the home page of the centre. */
const MOVED = {
  'https://www.netzerotekmer.com.tr/tr': 'https://www.netzerotekmer.com.tr/',
  'https://ikuantstekmer.com/tr/': 'https://www.ikuantstekmer.com/',
};
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const dayIn = (day, locale) => new Date(day).toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'UTC' });
/** The same day in the titles of the sources, which write the English one as "October 8, 2026". */
const DAY = { tr: /\d{1,2} \p{L}+ \d{4}/u, en: /\p{L}+ \d{1,2}, \d{4}/u };

const ENTITIES = { nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', uuml: 'ü', Uuml: 'Ü', ouml: 'ö', Ouml: 'Ö', ccedil: 'ç', Ccedil: 'Ç', rsquo: '’', lsquo: '‘', ndash: '–', acirc: 'â', icirc: 'î' };
/** The text of a piece of markup, on one line. */
const textOf = (markup) =>
  markup
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, code) => String.fromCodePoint(parseInt(code, hex ? 16 : 10)))
    .replace(/&(\w+);/g, (given, name) => ENTITIES[name] ?? given)
    .replace(/\s+/g, ' ')
    .trim();

const isAddress = (text) => /^https?:\/\/[^\s/]+\.[^\s]+$/.test(text) && URL.canParse(text);

async function pageOf(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.text();
}

/** A page of a province: the day it says it was updated, and the rows of its table. */
function listIn(html, url) {
  const day = textOf(html).match(/Güncelleme Tarihi:\s*(\d{1,2}) (\p{L}+) (\d{4})/u);
  const month = day ? MONTHS.indexOf(day[2]) + 1 : 0;
  if (!month) throw new Error(`${url} does not say when it was updated`);
  const [table, ...more] = html.match(/<table[\s\S]*?<\/table>/gi) ?? [];
  if (!table || more.length) throw new Error(`${url} holds ${table ? more.length + 1 : 0} tables, not one`);
  const [head, ...rows] = [...table.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map(([row]) => [...row.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(([, cell]) => cell).slice(-4));
  const names = head.map(textOf).join('|');
  if (names !== 'TEKMER ADI|ADRES|TELEFON|WEB ADRESİ') throw new Error(`${url} heads its table ${names}`);
  const centers = rows.map(([name, , , web]) => {
    // The address of the link, or the one that is written where the link is broken or missing.
    const link = textOf(web.match(/href="([^"]*)"/i)?.[1] ?? '');
    return { name: textOf(name), web: [link, textOf(web)].find(isAddress) ?? null };
  });
  return { updated: `${day[3]}-${String(month).padStart(2, '0')}-${day[1].padStart(2, '0')}`, centers };
}

/** The list as it is written: each centre on a line of its own. */
function write({ read: day, provinces }) {
  const lines = provinces
    .map(({ name, source, updated, centers }) => {
      const each = centers.map((center) => `        { "name": ${JSON.stringify(center.name)}, "web": ${JSON.stringify(center.web)} }`).join(',\n');
      return `    {\n      "name": ${JSON.stringify(name)},\n      "source": ${JSON.stringify(source)},\n      "updated": ${JSON.stringify(updated)},\n      "centers": [\n${each}\n      ]\n    }`;
    })
    .join(',\n');
  writeFileSync(LIST, `{\n  "read": ${JSON.stringify(day)},\n  "provinces": [\n${lines}\n  ]\n}\n`);
}

async function take() {
  const { provinces } = read(LIST);
  let text = readFileSync(SOURCES, 'utf8');
  const { sources } = JSON.parse(text);
  const overview = await pageOf(sources[OVERVIEW].url);
  const led = [...overview.matchAll(/sehir:\s*"([^"]+)"/g)].map(([, name]) => name);
  if (led.length === 0) throw new Error(`${sources[OVERVIEW].url} names no province`);
  const known = provinces.map(({ name }) => name);
  const apart = [...led.filter((name) => !known.includes(name)).map((name) => `KOSGEB leads to ${name}, which the list does not know`), ...known.filter((name) => !led.includes(name)).map((name) => `KOSGEB does not lead to ${name} any more`)];
  if (apart.length) throw new Error(apart.join('\n'));

  const now = await Promise.all(provinces.map(async ({ name, source }) => ({ name, source, ...listIn(await pageOf(sources[source].url), sources[source].url) })));
  const given = now.flatMap(({ centers }) => centers.map(({ web }) => web));
  for (const address of Object.keys(MOVED)) if (!given.includes(address)) console.log(`[tekmer] KOSGEB does not give ${address} any more: its line in MOVED can go`);
  for (const { centers } of now) for (const center of centers) center.web = MOVED[center.web] ?? center.web;
  for (const { name, source, updated, centers } of now) {
    const before = provinces.find((province) => province.name === name);
    if (before.centers.length !== centers.length || before.updated !== updated) console.log(`[tekmer] ${name}: ${before.centers.length} centres of ${before.updated} → ${centers.length} of ${updated}`);
    for (const locale of ['tr', 'en']) {
      const title = sources[source].title[locale];
      text = text.replace(JSON.stringify(title), () => JSON.stringify(title.replace(DAY[locale], dayIn(updated, locale))));
    }
  }
  write({ read: new Date().toLocaleDateString('sv', { timeZone: 'Europe/Istanbul' }), provinces: now.sort((a, b) => a.name.localeCompare(b.name, 'tr')) });
  writeFileSync(SOURCES, text);
}

/** What the list says that the page would draw wrong. */
function problems() {
  const { read: day, provinces } = read(LIST);
  const { sources, pages } = read(SOURCES);
  const onTheMap = new Set(read(MAP).objects.countries.geometries.map(({ properties }) => properties.NAME));
  const found = [];
  const isDay = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text ?? '') && !Number.isNaN(Date.parse(text));
  if (!isDay(day)) found.push(`read is not a date: ${day}`);
  if (!Array.isArray(provinces) || provinces.length === 0) return [...found, 'there are no provinces'];
  const twice = (names) => names.filter((name, at) => names.indexOf(name) !== at);
  for (const name of twice(provinces.map((province) => province.name))) found.push(`${name} is listed twice`);
  for (const { name, source, updated, centers } of provinces) {
    if (!onTheMap.has(name)) found.push(`the map has no province ${name}`);
    if (!isDay(updated) || updated > day) found.push(`${name} was updated on ${updated}, and the pages were read on ${day}`);
    if (!sources[source] || !pages.tekmer.includes(source)) found.push(`sources.json does not list ${source} for the page`);
    else if (isDay(updated)) for (const locale of ['tr', 'en']) if (!sources[source].title[locale].includes(dayIn(updated, locale))) found.push(`the title of ${source} (${locale}) does not say ${dayIn(updated, locale)}`);
    if (!Array.isArray(centers) || centers.length === 0) found.push(`${name} has no centres`);
  }
  const centers = provinces.flatMap((province) => province.centers ?? []);
  const unnamed = centers.filter(({ name }) => !name).length;
  if (unnamed) found.push(`${unnamed} centres have no name`);
  for (const name of twice(centers.map((center) => center.name))) found.push(`${name} is listed twice`);
  for (const { name, web } of centers) {
    if (web !== null && !isAddress(web)) found.push(`${name} has no web address in ${web}`);
    if (Object.hasOwn(MOVED, web)) found.push(`${name} is listed at ${web}, which leads to no page`);
  }
  return found;
}

const [asked] = process.argv.slice(2);
if (asked !== undefined && asked !== '--check') {
  console.error('Usage: npm run tekmer [-- --check]');
  process.exit(1);
}
try {
  if (asked === undefined) await take();
  const found = problems();
  const { read: day, provinces } = read(LIST);
  console.log(found.length ? `[tekmer] ✗ centers.json\n${found.map((line) => `    ${line}`).join('\n')}` : `[tekmer] ✓ centers.json: ${provinces.flatMap(({ centers }) => centers).length} centres in ${provinces.length} provinces, read on ${day}`);
  process.exitCode = found.length ? 1 : 0;
} catch (error) {
  console.error(`[tekmer] ✗ ${error.message}`);
  process.exitCode = 1;
}
