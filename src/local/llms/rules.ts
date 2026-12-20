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

import { readFileSync } from 'node:fs';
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
 * The statistics are read by the page while it runs, from the JSON files in
 * public/data. A line names what is drawn and where its data stands. The kind
 * of the centres is the name of the page's folder.
 */
const statistics = (say: (file: (name: string) => string, locale: string) => { tr: string; en: string }): RuleFn =>
  (_props, _node, context) => {
    const kind = path.basename(context.sourceDir ?? '');
    return inLanguage(say((name) => `${context.origin}/data/center-statistics/${kind}/${name}.json`, context.locale ?? 'tr'), context);
  };

export const rules: Record<string, RuleFn> = {
  ArtekBilingualLogo,
  TeamMember,
  SimpleFaq,
  SurveyRD: survey('SurveyRD'),
  SurveyDesign: survey('SurveyDesign'),
  CenterStatistics: statistics((file) => ({
    tr: `> [CenterStatistics] Başlıca göstergelerin interaktif panosu (toplam merkez ve personel, eğitim seviyeleri, tamamlanan/devam eden projeler, patentler, yabancı ortaklıklar). Ham veri: ${file('center_statistics')}`,
    en: `> [CenterStatistics] Interactive dashboard of headline figures (total centres and personnel, education levels, completed/ongoing projects, patents, foreign partnerships). Raw data: ${file('center_statistics')}`,
  })),
  CentersDataTable: statistics((file) => ({
    tr: `> [CentersDataTable] Tüm merkezleri listeleyen aranabilir interaktif tablo (ad, şehir, sektör). Ham veri: ${file('centers')}`,
    en: `> [CentersDataTable] Interactive searchable table listing every centre (name, city, sector). Raw data: ${file('centers')}. English sector names: ${file('sector_names_map')}.`,
  })),
  SectoralDistributionTab1: statistics((file, locale) => ({
    tr: `> [SectoralDistribution] Merkezlerin sektörel dağılımının interaktif treemap grafiği. Ham veri: ${file(`sectoral_distribution_data.${locale}`)}`,
    en: `> [SectoralDistribution] Interactive treemap chart of the centres' sectoral distribution. Raw data: ${file(`sectoral_distribution_data.${locale}`)}`,
  })),
  SectoralDistributionTab2: statistics((file, locale) => ({
    tr: `> [SectoralDistribution] Merkezlerin sektörel dağılımının interaktif tablosu. Ham veri: ${file(`sectoral_distribution_data.${locale}`)}`,
    en: `> [SectoralDistribution] Interactive table of the centres' sectoral distribution. Raw data: ${file(`sectoral_distribution_data.${locale}`)}`,
  })),
  RegionalDistributionTab1: statistics((file) => ({
    tr: `> [RegionalDistribution] Merkezlerin illere göre dağılımının interaktif koroplet haritası. Ham veri: ${file('regional_distribution_raw_data')}`,
    en: `> [RegionalDistribution] Interactive choropleth map of the centres' distribution by province. Raw data: ${file('regional_distribution_raw_data')}`,
  })),
  RegionalDistributionTab2: statistics((file) => ({
    tr: `> [RegionalDistribution] Merkezlerin illere göre dağılımının interaktif tablosu. Ham veri: ${file('regional_distribution_raw_data')}`,
    en: `> [RegionalDistribution] Interactive table of the centres' distribution by province. Raw data: ${file('regional_distribution_raw_data')}`,
  })),
};
