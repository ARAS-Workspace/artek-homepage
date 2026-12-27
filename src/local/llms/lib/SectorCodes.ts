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

import type { RuleFn } from '@tools/agentic-data-builder/lib/types.js';

import { guideOf } from './_shared/guide.ts';
import { read } from './_shared/read.ts';

/** The sectors with the higher minimum of an R&D centre: each code with its name, under its division. */
export const SectorCodes: RuleFn = ({ of }, _node, context) => {
  const file = path.join(context.sourceDir ?? '', 'components/SectorCodes', `lang.${context.locale}.json`);
  const t = read<{ title: string; divisions: { motorVehicles: string; otherTransport: string }; codes: Record<string, string>; rest: { value: string; text: string }; note: string }>(file);
  const under = (division: string) => Object.entries(t.codes).filter(([code]) => code.startsWith(division)).map(([code, name]) => `${code.length > 5 ? '  ' : ''}- ${code}: ${name}`);
  return [`### ${t.title}`, [`**${t.divisions.motorVehicles}**`, '', ...under('29')].join('\n'), [`**${t.divisions.otherTransport}**`, '', ...under('30')].join('\n'), `**${t.rest.value}:** ${t.rest.text}.`, `${t.note} ${guideOf(context).numbers(of)}`].join('\n\n');
};
