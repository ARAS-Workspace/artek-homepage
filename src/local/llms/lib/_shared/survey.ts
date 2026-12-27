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

import { inLanguage } from './language.ts';

const CENTRE = {
  SurveyRD: { tr: 'Ar-Ge Merkezi', en: 'R&D Centre' },
  SurveyDesign: { tr: 'Tasarım Merkezi', en: 'Design Centre' },
};

/** The surveys are filled in on the page: a line says what each one asks. */
export const survey = (tag: keyof typeof CENTRE): RuleFn => (_props, _node, context) => {
  const centre = inLanguage(CENTRE[tag], context);
  return inLanguage({
    tr: `> [${tag}] 6 soruluk ${centre} uygunluk öz-değerlendirme anketi (Sanayi ve Teknoloji Bakanlığı kriterleri) — canlı sayfada doldurulabilir.`,
    en: `> [${tag}] A 6-question ${centre} eligibility self-assessment survey (Ministry of Industry and Technology criteria) — take it on the live page.`,
  }, context);
};
