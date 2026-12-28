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

import { cautionOf } from './_shared/guide.ts';
import { inLanguage } from './_shared/language.ts';

/** The calculator is filled in on the page: a line says what it works out, with the page's own word on its bounds. */
export const TubitakShareCalculator: RuleFn = (_props, _node, context) =>
  `${inLanguage({
    tr: '> [TubitakShareCalculator] 1505 projesinde destek kapsamındaki bütçeyi ve müşteri kuruluşun ölçeğini alıp TÜBİTAK katkısını ve müşteri kuruluşun payını hesaplayan araç. Canlı sayfada kullanılabilir.',
    en: '> [TubitakShareCalculator] A tool that takes the budget within the scope of support of a 1505 project and the size of the customer organization, and calculates the TÜBİTAK contribution and the share of the customer organization. It can be used on the live page.',
  }, context)} ${cautionOf(context, 'components/TubitakShareCalculator')}`;
