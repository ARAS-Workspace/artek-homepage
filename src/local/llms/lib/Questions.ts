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

import { questionsOf } from './_shared/guide.ts';
import { Provision } from './Provision.ts';

/**
 * The questions of a page of the guide: under each, the provision first, then
 * what it means. The provision is written by its own rule, called here as a
 * function: the table is not asked for it.
 */
export const Questions: RuleFn = (_props, node, context) =>
  questionsOf(context)
    .map(({ question, provision, answer }) => [`### ${question}`, Provision({ of: provision }, node, context), answer].join('\n\n'))
    .join('\n\n');
