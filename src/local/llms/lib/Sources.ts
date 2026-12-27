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

import { readFileSync } from 'node:fs';

import type { RuleFn } from '@tools/agentic-data-builder/lib/types.js';

import { guideOf, questionsOf } from './_shared/guide.ts';

/** Every source of the page under its number. One that nothing on the page cites stops the run. */
export const Sources: RuleFn = (_props, _node, context) => {
  const { page, given, listed, text, provisionOf } = guideOf(context);
  const body = readFileSync(context.sourcePath ?? '', 'utf8');
  const cited = new Set([...body.matchAll(/<(?:Cite|KeyFact|SectorCodes)\b[^>]*\sof="([^"]+)"/g)].flatMap(([, of]) => of.split(' ')));
  for (const [, id] of body.matchAll(/<Provision\b[^>]*\sof="([^"]+)"/g)) cited.add(provisionOf(id).source);
  if (body.includes('<Questions')) for (const { provision } of questionsOf(context)) cited.add(provisionOf(provision).source);
  const idle = listed.filter((id) => !cited.has(id));
  if (idle.length > 0) throw new Error(`support guide: sources.json lists ${idle.join(', ')} for ${page}, which cites it nowhere`);
  return listed
    .map((id, index) => `- [${index + 1}] ${text(given.sources[id].publisher)} · [${text(given.sources[id].title)}](${given.sources[id].url})`)
    .join('\n');
};
