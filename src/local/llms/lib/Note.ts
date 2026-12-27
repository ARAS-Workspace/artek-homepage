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

import { inside } from './_shared/guide.ts';

/** A passage set apart, as a quote under its title. */
export const Note: RuleFn = ({ title }, node, context) =>
  [`**${title}**`, ...inside(node.children, context).trim().split('\n\n')].map((part) => `> ${part.replace(/\n/g, '\n> ')}`).join('\n>\n');
