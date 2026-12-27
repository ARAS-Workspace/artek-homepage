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

import { guideOf } from './_shared/guide.ts';
import { languageOf } from './_shared/language.ts';

/** A sentence of a law or a regulation in its own words, with the article it stands in. */
export const Provision: RuleFn = ({ of }, _node, context) => {
  const { provisionOf, numbers, text } = guideOf(context);
  const { source, where, quote, translation, before, after } = provisionOf(String(of));
  const shown = (words: string) => `“${before ? '… ' : ''}${words}${after ? ' …' : ''}”`;
  const translated = languageOf(context) === 'tr' ? [] : [`Our translation: ${shown(translation)}`];
  return [`**${text(where)}** ${numbers(source)}`, shown(quote), ...translated].map((part) => `> ${part}`).join('\n>\n');
};
