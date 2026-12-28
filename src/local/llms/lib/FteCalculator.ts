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
export const FteCalculator: RuleFn = (_props, _node, context) =>
  `${inLanguage({
    tr: '> [FteCalculator] Ekipteki kişi sayısını ve ayrılan süreyi alıp tam zaman eşdeğerini (TZE) hesaplayan araç. Canlı sayfada kullanılabilir.',
    en: '> [FteCalculator] A tool that works out the full-time equivalent (FTE) of a team from the number of people on it and the share of their time. It can be used on the live page.',
  }, context)} ${cautionOf(context, '../_shared/components/FteCalculator')}`;
