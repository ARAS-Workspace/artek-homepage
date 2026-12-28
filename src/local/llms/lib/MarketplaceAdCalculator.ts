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
export const MarketplaceAdCalculator: RuleFn = (_props, _node, context) =>
  `${inLanguage({
    tr: '> [MarketplaceAdCalculator] Reklam üzerinden dönen satışları ve dijital pazaryeri tanıtım giderini alıp %20 sınırı ve destek oranıyla dijital pazaryeri tanıtım desteğini hesaplayan araç. Canlı sayfada kullanılabilir.',
    en: '> [MarketplaceAdCalculator] A tool that takes the sales generated through the advertising and the digital marketplace promotion expense and calculates the digital marketplace promotion support with the 20% limit and the support rate. It can be used on the live page.',
  }, context)} ${cautionOf(context, 'components/MarketplaceAdCalculator')}`;
