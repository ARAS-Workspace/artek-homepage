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

import { inLanguage } from './_shared/language.ts';

/** The map draws the same counts as the table of the next tab. */
export const RegionalDistributionTab1: RuleFn = (_props, _node, context) =>
  inLanguage({
    tr: '> [RegionalDistribution] Merkezlerin illere göre dağılımının haritası. İllerin sayıları bir sonraki sekmenin tablosunda.',
    en: '> [RegionalDistribution] Map of the centres by province. The counts of the provinces are in the table of the next tab.',
  }, context);
