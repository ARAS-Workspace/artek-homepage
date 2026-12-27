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
import path from 'node:path';

import type { RuleFn } from '@tools/agentic-data-builder/lib/types.js';

/** The questions and their answers in full, read from the JSON the page imports. */
export const SimpleFaq: RuleFn = ({ content, title }, _node, { imports, sourceDir }) => {
  const file = typeof content === 'object' && imports.get(content.expression.trim());
  if (!file || !sourceDir) throw new Error('SimpleFaq: the page hands it no imported file of questions');
  const items: { question: string; answer: string }[] = JSON.parse(readFileSync(path.resolve(sourceDir, file), 'utf8'));
  const heading = typeof title === 'string' ? [`## ${title}`] : [];
  return [...heading, ...items.map(({ question, answer }) => `### ${question}\n\n${answer}`)].join('\n\n');
};
