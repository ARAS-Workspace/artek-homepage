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

import type { RuleFn } from '@tools/agentic-data-builder/lib/types.js';

import { inLanguage } from './language.ts';
import { read } from './read.ts';

const CENTRE = {
  SurveyRD: { tr: 'Ar-Ge Merkezi', en: 'R&D Centre', data: 'survey-rd' },
  SurveyDesign: { tr: 'Tasarım Merkezi', en: 'Design Centre', data: 'survey-design' },
};

/** The surveys are filled in on the page: a line says what each one is for, and its statements follow as the page asks them. */
export const survey = (tag: keyof typeof CENTRE): RuleFn => (_props, _node, context) => {
  const centre = inLanguage(CENTRE[tag], context);
  const statements = read<string[]>(path.join(context.sourceDir ?? '', 'data', CENTRE[tag].data, `questions.${context.locale}.json`));
  const line = inLanguage({
    tr: `> [${tag}] ${statements.length} soruluk ${centre} uygunluk öz-değerlendirme anketi (Sanayi ve Teknoloji Bakanlığı kriterleri) — canlı sayfada doldurulabilir. Ziyaretçi her ifadeye evet ya da hayır der:`,
    en: `> [${tag}] A ${statements.length}-question ${centre} eligibility self-assessment survey (Ministry of Industry and Technology criteria) — take it on the live page. The visitor answers yes or no to each statement:`,
  }, context);
  return `${line}\n\n${statements.map((statement, at) => `${at + 1}. ${statement}`).join('\n')}`;
};
