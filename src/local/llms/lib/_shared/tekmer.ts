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

import type { RuleContext } from '@tools/agentic-data-builder/lib/types.js';

import { read } from './read.ts';

/**
 * The page of the technology centres draws its numbers and its lists from the
 * file beside it (tekmer/data/centers.json, written by scripts/tekmer.js),
 * under the texts of its own components. The rules read the same files.
 */
interface Centers {
  read: string;
  provinces: { name: string; source: string; updated: string; centers: { name: string; web: string | null }[] }[];
}

export function tekmerOf(context: RuleContext) {
  const folder = context.sourceDir;
  if (!folder) throw new Error('tekmer: the rule is given no page folder');
  const { read: day, provinces } = read<Centers>(path.join(folder, 'data/centers.json'));
  const centers = provinces.flatMap(({ name: city, centers: own }) => own.map((center) => ({ ...center, city }))).sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  const texts = <Texts,>(component: string): Texts => read<Texts>(path.join(folder, 'components', component, `lang.${context.locale}.json`));
  /** A day of the file as the page writes it. */
  const dayIn = (given: string) => new Date(given).toLocaleDateString(context.locale ?? 'en', { dateStyle: 'long', timeZone: 'UTC' });
  return { day, provinces, centers, texts, dayIn };
}
