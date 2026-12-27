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

import { GUIDE, guideOf } from './_shared/guide.ts';
import { inLanguage } from './_shared/language.ts';

/** The way back to the overview and the day the page is of. */
export const TopicTrail: RuleFn = (_props, _node, context) => {
  const { page, asOf, topics, text } = guideOf(context);
  const day = inLanguage({ tr: `${asOf} tarihi itibarıyladır.`, en: `As of ${asOf}.` }, context);
  if (page === 'home') return day;
  return `[${inLanguage({ tr: 'Destek Rehberi', en: 'Support Guide' }, context)}](${GUIDE}) / ${text(topics[page].name)}. ${day}`;
};
