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

/**
 * What the llms texts of this site say where a page draws one of the site's
 * own components: component tag → rule. The generator reads this file
 * (npm run generate-llms, tools/agentic-data-builder/lib/generate.js), the
 * application does not. The components every site has carry their rules in the
 * generator itself.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import type { RuleContext, RuleFn } from '../../../tools/agentic-data-builder/lib/types.js';

/** The text of a language. One the rule has no text in gets the Turkish one. */
const inLanguage = <Text,>(texts: { tr: Text; en: Text }, { locale }: RuleContext): Text =>
  locale === 'en' ? texts.en : texts.tr;

/** The name of the company with the slogan the logo carries in that language. */
const ArtekBilingualLogo: RuleFn = (_props, _node, context) =>
  `**ARTEK** — *${inLanguage({ tr: 'Yenilik, Strateji, Sonuç.', en: 'Innovation, Strategy, Results.' }, context)}*`;

const LINK = /{\s*text:\s*['"]([^'"]+)['"]\s*,\s*url:\s*['"]([^'"]+)['"]\s*,?\s*}/g;

/** One list item: the name, the title and the links. The portrait is left out. */
const TeamMember: RuleFn = ({ name, title, links }) => {
  const given = typeof links === 'object' ? [...links.expression.matchAll(LINK)] : [];
  const head = [typeof name === 'string' && `**${name}**`, title].filter((part) => typeof part === 'string').join(' — ');
  return [`- ${head}`, ...given.map(([, text, url]) => `[${text}](${url})`)].join(' · ');
};

/** The questions and their answers in full, read from the JSON the page imports. */
const SimpleFaq: RuleFn = ({ content, title }, _node, { imports, sourceDir }) => {
  const file = typeof content === 'object' && imports.get(content.expression.trim());
  if (!file || !sourceDir) throw new Error('SimpleFaq: the page hands it no imported file of questions');
  const items: { question: string; answer: string }[] = JSON.parse(readFileSync(path.resolve(sourceDir, file), 'utf8'));
  const heading = typeof title === 'string' ? [`## ${title}`] : [];
  return [...heading, ...items.map(({ question, answer }) => `### ${question}\n\n${answer}`)].join('\n\n');
};

const CENTRE = {
  SurveyRD: { tr: 'Ar-Ge Merkezi', en: 'R&D Centre' },
  SurveyDesign: { tr: 'Tasarım Merkezi', en: 'Design Centre' },
};

/** The surveys are filled in on the page: a line says what each one asks. */
const survey = (tag: keyof typeof CENTRE): RuleFn => (_props, _node, context) => {
  const centre = inLanguage(CENTRE[tag], context);
  return inLanguage({
    tr: `> [${tag}] 6 soruluk ${centre} uygunluk öz-değerlendirme anketi (Sanayi ve Teknoloji Bakanlığı kriterleri) — canlı sayfada doldurulabilir.`,
    en: `> [${tag}] A 6-question ${centre} eligibility self-assessment survey (Ministry of Industry and Technology criteria) — take it on the live page.`,
  }, context);
};

/**
 * The statistics pages draw their figures from the data beside them
 * (_shared/data: one file for each kind of centre, sectors.json for the
 * groups). The text carries the figures themselves, under the labels the
 * page shows: each component's own lang file. The kind of the centres is the
 * name of the page's folder. A figure is written without separators, so it
 * reads the same in both languages.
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

const read = <Data,>(file: string): Data => JSON.parse(readFileSync(file, 'utf8'));

/**
 * The data of a kind of centre, the page's own unless another is named, the
 * groups of sectors, and a reader of the components' texts.
 */
function statisticsOf(context: RuleContext, folder = path.basename(context.sourceDir ?? '')) {
  if (!context.sourceDir) throw new Error('statistics: the rule is given no page folder');
  const shared = path.resolve(context.sourceDir, '../_shared');
  const locale: 'tr' | 'en' = context.locale === 'en' ? 'en' : 'tr';
  const kind: 'rd' | 'design' = folder === 'design-centers' ? 'design' : 'rd';
  const data = read<Statistics>(path.join(shared, 'data', `${folder}.json`));
  const groups = read<Sectors>(path.join(shared, 'data', 'sectors.json')).groups;
  const texts = <Texts,>(component: string): Texts => read<Texts>(path.join(shared, 'components', component, 'lang', `${locale}.json`));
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

const table = (head: string[], rows: (string | number)[][]): string =>
  [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((row) => `| ${row.join(' | ')} |`)].join('\n');

interface CenterTexts {
  centersStatistics: {
    activeCenters: string;
    totalPersonnel: string;
    educationLevel: { title: string; bachelor: string; master: string; doctorate: string };
    projects: { title: string; completed: string; ongoing: string };
    patents: { title: string; total: string; registered: string; applied: string };
    foreignPartnership: string;
  };
  centerType: Record<'rd' | 'design', string>;
}

/** The headline figures, with the date they are of. */
const CenterStatistics: RuleFn = (_props, _node, context) => {
  const { kind, data, texts } = statisticsOf(context);
  const { centersStatistics: t, centerType } = texts<CenterTexts>('CentersStatistics');
  const { summary } = data;
  const of = (text: string) => text.replace('{centerType}', centerType[kind]);
  return [
    inLanguage({ tr: `Veriler ${data.asOf} tarihi itibarıyladır.`, en: `The figures are as of ${data.asOf}.` }, context),
    table([inLanguage({ tr: 'Gösterge', en: 'Figure' }, context), inLanguage({ tr: 'Sayı', en: 'Count' }, context)], [
      [of(t.activeCenters), data.centers.length],
      [t.totalPersonnel, summary.totalPersonnel],
      [`${t.educationLevel.title}: ${t.educationLevel.bachelor}`, summary.educationLevel.bachelor],
      [`${t.educationLevel.title}: ${t.educationLevel.master}`, summary.educationLevel.master],
      [`${t.educationLevel.title}: ${t.educationLevel.doctorate}`, summary.educationLevel.doctorate],
      [t.projects.completed, summary.projects.completed],
      [t.projects.ongoing, summary.projects.ongoing],
      [t.patents.total, summary.patents.total],
      [t.patents.registered, summary.patents.registered],
      [t.patents.applied, summary.patents.applied],
      [of(t.foreignPartnership), summary.foreignPartnership],
    ]),
  ].join('\n\n');
};

/** Every centre: its name, its province and its sector. */
const CentersDataTable: RuleFn = (_props, _node, context) => {
  const { data, texts, sectorName } = statisticsOf(context);
  const { headers } = texts<{ centersDataTable: { headers: Record<'companyName' | 'city' | 'sector', string> } }>('CentersDataTable').centersDataTable;
  return table([headers.companyName, headers.city, headers.sector], data.centers.map((center) => [center.name, center.city, sectorName(center.sector)]));
};

interface CountTexts {
  headers: Record<string, string>;
}
const centreCount = (texts: CountTexts, centerType: Record<'rd' | 'design', string>, kind: 'rd' | 'design') =>
  texts.headers.centerCount.replace('{centerType}', centerType[kind]);

/** The provinces that have centres, the most first. */
const RegionalDistributionTab2: RuleFn = (_props, _node, context) => {
  const { kind, data, texts, count } = statisticsOf(context);
  const own = texts<{ regionalDistributionDataTable: CountTexts; centerType: Record<'rd' | 'design', string> }>('RegionalDistributionDataTable');
  const t = own.regionalDistributionDataTable;
  return table([t.headers.city, centreCount(t, own.centerType, kind)], count(data.centers.map((center) => center.city)));
};

/** The map draws the same counts as the table of the next tab. */
const RegionalDistributionTab1: RuleFn = (_props, _node, context) =>
  inLanguage({
    tr: '> [RegionalDistribution] Merkezlerin illere göre dağılımının haritası. İllerin sayıları bir sonraki sekmenin tablosunda.',
    en: '> [RegionalDistribution] Map of the centres by province. The counts of the provinces are in the table of the next tab.',
  }, context);

/** The sectors that have centres, the most first. */
const SectoralDistributionTab2: RuleFn = (_props, _node, context) => {
  const { kind, data, texts, count, sectorName } = statisticsOf(context);
  const own = texts<{ sectoralDistributionDataTable: CountTexts; centerType: Record<'rd' | 'design', string> }>('SectoralDistributionDataTable');
  const t = own.sectoralDistributionDataTable;
  const rows = count(data.centers.map((center) => center.sector)).map(([sector, value]) => [sectorName(sector), value]);
  return table([t.headers.sector, centreCount(t, own.centerType, kind)], rows);
};

/** The treemap draws the sectors in their groups: the groups, with the centres and the sectors of each. */
const SectoralDistributionTab1: RuleFn = (_props, _node, context) => {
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

/** The two kinds of centre and a component's texts, for the overview: its components stand in the page's own folder. */
function overviewOf<Texts>(context: RuleContext, component: string) {
  const kinds = [statisticsOf(context, 'rd-centers'), statisticsOf(context, 'design-centers')];
  const t = read<Texts>(path.join(context.sourceDir ?? '', 'components', component, 'lang', `${kinds[0].locale}.json`));
  return { kinds, t };
}

interface OverviewCard { title: string; link: string }
interface OverviewTexts { active: string; personnel: string; ongoingProjects: string; rd: OverviewCard; design: OverviewCard }

/** The two cards: each kind of centre with its count and the way to its page. */
const CentersOverview: RuleFn = (_props, _node, context) => {
  const { kinds, t } = overviewOf<OverviewTexts>(context, 'CentersOverview');
  return kinds
    .map(({ kind, data }) => `- [${t[kind].title}](/services/consultancy/statistics/${kind === 'rd' ? 'rd' : 'design'}-centers): ${data.centers.length} (${t.active.replace('{date}', data.asOf)})`)
    .join('\n');
};

interface ComparisonTexts { figure: string; rd: string; design: string; figures: Record<string, string> }

/** The headline figures of the two kinds, the rows the page shows. */
const CentersComparison: RuleFn = (_props, _node, context) => {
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

/** The five sectors or provinces with the most centres, for each kind. */
const LeadingCounts: RuleFn = ({ of }, _node, context) => {
  const { kinds, t } = overviewOf<Record<'rd' | 'design', string>>(context, 'LeadingCounts');
  const name = inLanguage({ tr: of === 'sector' ? 'Sektör' : 'İl', en: of === 'sector' ? 'Sector' : 'Province' }, context);
  const centres = inLanguage({ tr: 'Merkez', en: 'Centers' }, context);
  return kinds
    .map(({ kind, data, count, sectorName }) => {
      const leading = count(data.centers.map((center) => (of === 'sector' ? center.sector : center.city))).slice(0, 5);
      return `### ${t[kind]}\n\n${table([name, centres], leading.map(([given, value]) => [of === 'sector' ? sectorName(given) : given, value]))}`;
    })
    .join('\n\n');
};

/**
 * The support guide draws its topics and its sources from the data beside its
 * pages (support-guide/_shared/data). A page is named by its folder there. A
 * source or a topic the data does not hold stops the run.
 */
interface GuideText { tr: string; en: string }
interface GuideTopics {
  overview: { asOf: string };
  groups: Record<string, GuideText>;
  topics: Record<string, { group: string; asOf?: string; name: GuideText; covers: GuideText }>;
}
interface GuideProvision { source: string; where: GuideText; quote: string; translation: string; before?: boolean; after?: boolean }
interface GuideQuestion { question: string; provision: string; answer: string }
interface GuideSources {
  groups: Record<string, GuideText>;
  sources: Record<string, { group: string; publisher: GuideText; title: GuideText; url: string }>;
  pages: Record<string, string[]>;
}

const GUIDE = '/services/consultancy/support-guide';

function guideOf(context: RuleContext) {
  if (!context.sourceDir) throw new Error('support guide: the rule is given no page folder');
  const page = path.basename(context.sourceDir);
  const file = (name: string) => path.resolve(context.sourceDir ?? '', '../_shared/data', name);
  const { overview, groups, topics } = read<GuideTopics>(file('topics.json'));
  const given = read<GuideSources>(file('sources.json'));
  const text = (texts: GuideText) => inLanguage(texts, context);
  const listed = given.pages[page] ?? [];
  /** The numbers of the sources an attribute names. */
  const numbers = (of: unknown) =>
    String(of)
      .split(' ')
      .map((id) => {
        if (!listed.includes(id)) throw new Error(`support guide: ${page} cites ${id}, which sources.json does not list for it`);
        return `[${listed.indexOf(id) + 1}]`;
      })
      .join(' ');
  const provisions = read<Record<string, GuideProvision>>(file('provisions.json'));
  const provisionOf = (id: string) => {
    if (!provisions[id]) throw new Error(`support guide: provisions.json holds no provision ${id}`);
    return provisions[id];
  };
  /** A topic as a list item: a link once it has a page. */
  const item = (id: string) => {
    const topic = topics[id];
    if (!topic) throw new Error(`support guide: topics.json holds no topic ${id}`);
    if (topic.asOf && !existsSync(path.resolve(context.sourceDir ?? '', '..', id))) throw new Error(`support guide: topics.json gives ${id} a date, and it has no page`);
    const name = topic.asOf ? `[${text(topic.name)}](${GUIDE}/${id})` : text(topic.name);
    return `- ${name}: ${text(topic.covers)}`;
  };
  const asOf = page === 'home' ? overview.asOf : topics[page]?.asOf;
  return { page, asOf, groups, topics, given, listed, text, numbers, item, provisionOf };
}

/** The way back to the overview and the day the page is of. */
const TopicTrail: RuleFn = (_props, _node, context) => {
  const { page, asOf, topics, text } = guideOf(context);
  const day = inLanguage({ tr: `${asOf} tarihi itibarıyladır.`, en: `As of ${asOf}.` }, context);
  if (page === 'home') return day;
  return `[${inLanguage({ tr: 'Destek Rehberi', en: 'Support Guide' }, context)}](${GUIDE}) / ${text(topics[page].name)}. ${day}`;
};

/** The topics in their groups, all of them: the text has no goal to pick. */
const TopicFinder: RuleFn = (_props, _node, context) => {
  const { groups, topics, text, item } = guideOf(context);
  return Object.entries(groups)
    .map(([group, name]) => [`### ${text(name)}`, Object.keys(topics).filter((id) => topics[id].group === group).map(item).join('\n')].join('\n\n'))
    .join('\n\n');
};

const RelatedTopics: RuleFn = ({ of }, _node, context) => String(of).split(' ').map(guideOf(context).item).join('\n');

const Cite: RuleFn = ({ of }, _node, context) => guideOf(context).numbers(of);

/** Every source of the page under its number. One that nothing on the page cites stops the run. */
const Sources: RuleFn = (_props, _node, context) => {
  const { page, given, listed, text, provisionOf } = guideOf(context);
  const body = readFileSync(context.sourcePath ?? '', 'utf8');
  const cited = new Set([...body.matchAll(/<(?:Cite|KeyFact|SectorCodes)\b[^>]*\sof="([^"]+)"/g)].flatMap(([, of]) => of.split(' ')));
  for (const [, id] of body.matchAll(/<Provision\b[^>]*\sof="([^"]+)"/g)) cited.add(provisionOf(id).source);
  if (body.includes('<Questions')) for (const { provision } of questionsOf(context)) cited.add(provisionOf(provision).source);
  const idle = listed.filter((id) => !cited.has(id));
  if (idle.length > 0) throw new Error(`support guide: sources.json lists ${idle.join(', ')} for ${page}, which cites it nowhere`);
  return listed
    .map((id, index) => `- [${index + 1}] ${text(given.sources[id].publisher)} · [${text(given.sources[id].title)}](${given.sources[id].url})`)
    .join('\n');
};

/** The nodes inside a component of the guide as Markdown. A kind of node it does not know stops the run. */
const inside = (nodes: object[], context: RuleContext): string =>
  nodes
    .map((given) => {
      const node = given as { type: string; value?: string; url?: string; name?: string; children?: object[]; attributes?: { name: string; value: string }[] };
      const text = () => inside(node.children ?? [], context);
      if (node.type === 'text') return node.value;
      if (node.type === 'paragraph') return `${text()}\n\n`;
      if (node.type === 'strong') return `**${text()}**`;
      if (node.type === 'emphasis') return `_${text()}_`;
      if (node.type === 'link') return `[${text()}](${node.url})`;
      if (node.name === 'Cite') return guideOf(context).numbers(node.attributes?.find(({ name }) => name === 'of')?.value);
      throw new Error(`support guide: no rule for ${node.name ?? node.type} inside a component`);
    })
    .join('');

/** The values at the head of a topic, one list item each. */
const KeyFacts: RuleFn = (_props, node, context) =>
  (node.children as { name?: string; attributes: { name: string; value: string }[] }[])
    .filter(({ name }) => name === 'KeyFact')
    .map(({ attributes }) => {
      const { label, value, note, of } = Object.fromEntries(attributes.map((attribute) => [attribute.name, attribute.value]));
      return `- **${label}:** ${value}. ${note}. ${guideOf(context).numbers(of)}`;
    })
    .join('\n');

/** A passage set apart, as a quote under its title. */
const Note: RuleFn = ({ title }, node, context) =>
  [`**${title}**`, ...inside(node.children, context).trim().split('\n\n')].map((part) => `> ${part.replace(/\n/g, '\n> ')}`).join('\n>\n');

/** A sentence of a law or a regulation in its own words, with the article it stands in. */
const Provision: RuleFn = ({ of }, _node, context) => {
  const { provisionOf, numbers, text } = guideOf(context);
  const { source, where, quote, translation, before, after } = provisionOf(String(of));
  const shown = (words: string) => `“${before ? '… ' : ''}${words}${after ? ' …' : ''}”`;
  const translated = context.locale === 'en' ? [`Our translation: ${shown(translation)}`] : [];
  return [`**${text(where)}** ${numbers(source)}`, shown(quote), ...translated].map((part) => `> ${part}`).join('\n>\n');
};

/** The questions of a page of the guide, read from the folder the page takes them from: the provision first, then what it means. */
const questionsOf = (context: RuleContext) =>
  read<GuideQuestion[]>(path.join(context.sourceDir ?? '', 'data/faq', context.locale === 'en' ? 'en' : 'tr', 'data.json'));
const Questions: RuleFn = (_props, node, context) =>
  questionsOf(context)
    .map(({ question, provision, answer }) => [`### ${question}`, Provision({ of: provision }, node, context), answer].join('\n\n'))
    .join('\n\n');

/** The sectors with the higher minimum of an R&D centre: each code with its name, under its division. */
const SectorCodes: RuleFn = ({ of }, _node, context) => {
  const file = path.join(context.sourceDir ?? '', 'components/SectorCodes/lang', `${context.locale === 'en' ? 'en' : 'tr'}.json`);
  const t = read<{ title: string; divisions: { motorVehicles: string; otherTransport: string }; codes: Record<string, string>; rest: { value: string; text: string }; note: string }>(file);
  const under = (division: string) => Object.entries(t.codes).filter(([code]) => code.startsWith(division)).map(([code, name]) => `${code.length > 5 ? '  ' : ''}- ${code}: ${name}`);
  return [`### ${t.title}`, [`**${t.divisions.motorVehicles}**`, '', ...under('29')].join('\n'), [`**${t.divisions.otherTransport}**`, '', ...under('30')].join('\n'), `**${t.rest.value}:** ${t.rest.text}.`, `${t.note} ${guideOf(context).numbers(of)}`].join('\n\n');
};

/** The calculator is filled in on the page: a line says what it works out. */
const FteCalculator: RuleFn = (_props, _node, context) =>
  inLanguage({
    tr: '> [FteCalculator] Ekipteki kişi sayısını ve ayrılan süreyi alıp tam zaman eşdeğerini (TZE) hesaplayan araç. Canlı sayfada kullanılabilir.',
    en: '> [FteCalculator] A tool that works out the full-time equivalent (FTE) of a team from the number of people on it and the share of their time. It can be used on the live page.',
  }, context);

const SupportStaffCalculator: RuleFn = (_props, _node, context) =>
  inLanguage({
    tr: '> [SupportStaffCalculator] Toplam çalışan ile Ar-Ge ve tasarım personeli sayısını alıp teşvikten yararlanabilecek destek personeli sınırını hesaplayan araç. Canlı sayfada kullanılabilir.',
    en: '> [SupportStaffCalculator] A tool that takes the total number of employees and the number of R&D and design personnel and calculates the limit on support staff who can benefit from the incentive. It can be used on the live page.',
  }, context);

const TubitakShareCalculator: RuleFn = (_props, _node, context) =>
  inLanguage({
    tr: '> [TubitakShareCalculator] 1505 projesinde destek kapsamındaki bütçeyi ve müşteri kuruluşun ölçeğini alıp TÜBİTAK katkısını ve müşteri kuruluşun payını hesaplayan araç. Canlı sayfada kullanılabilir.',
    en: '> [TubitakShareCalculator] A tool that takes the budget within the scope of support of a 1505 project and the size of the customer organization, and calculates the TÜBİTAK contribution and the share of the customer organization. It can be used on the live page.',
  }, context);

const UdhamSupportCalculator: RuleFn = (_props, _node, context) =>
  inLanguage({
    tr: '> [UdhamSupportCalculator] Desteklemeye esas harcama tutarını, destek oranını ve çağrının proje başına üst sınırını alıp UDHAM’ın destek tutarını ve kuruluşun payını hesaplayan araç. Canlı sayfada kullanılabilir.',
    en: '> [UdhamSupportCalculator] A tool that takes the expenditure amount on which the support is based, the support rate and the call\'s upper limit per project, and calculates UDHAM\'s support amount and the organization\'s share. It can be used on the live page.',
  }, context);

const MarketplaceAdCalculator: RuleFn = (_props, _node, context) =>
  inLanguage({
    tr: '> [MarketplaceAdCalculator] Reklam üzerinden dönen satışları ve dijital pazaryeri tanıtım giderini alıp %20 sınırı ve destek oranıyla dijital pazaryeri tanıtım desteğini hesaplayan araç. Canlı sayfada kullanılabilir.',
    en: '> [MarketplaceAdCalculator] A tool that takes the sales generated through the advertising and the digital marketplace promotion expense and calculates the digital marketplace promotion support with the 20% limit and the support rate. It can be used on the live page.',
  }, context);

export const rules: Record<string, RuleFn> = {
  ArtekBilingualLogo,
  TeamMember,
  SimpleFaq,
  SurveyRD: survey('SurveyRD'),
  SurveyDesign: survey('SurveyDesign'),
  CenterStatistics,
  CentersOverview,
  CentersComparison,
  LeadingCounts,
  CentersDataTable,
  SectoralDistributionTab1,
  SectoralDistributionTab2,
  RegionalDistributionTab1,
  RegionalDistributionTab2,
  TopicTrail,
  TopicFinder,
  RelatedTopics,
  Cite,
  Sources,
  KeyFacts,
  Note,
  Provision,
  Questions,
  SectorCodes,
  FteCalculator,
  SupportStaffCalculator,
  TubitakShareCalculator,
  UdhamSupportCalculator,
  MarketplaceAdCalculator,
};
