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
export const SupportStaffCalculator: RuleFn = (_props, _node, context) =>
  `${inLanguage({
    tr: '> [SupportStaffCalculator] Toplam çalışan ile Ar-Ge ve tasarım personeli sayısını alıp teşvikten yararlanabilecek destek personeli sınırını hesaplayan araç. Canlı sayfada kullanılabilir.',
    en: '> [SupportStaffCalculator] A tool that takes the total number of employees and the number of R&D and design personnel and calculates the limit on support staff who can benefit from the incentive. It can be used on the live page.',
  }, context)} ${cautionOf(context, 'components/SupportStaffCalculator')}`;
