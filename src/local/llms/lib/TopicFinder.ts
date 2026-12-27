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

import { guideOf } from './_shared/guide.ts';

/** The topics in their groups, all of them: the text has no goal to pick. */
export const TopicFinder: RuleFn = (_props, _node, context) => {
  const { groups, topics, text, item } = guideOf(context);
  return Object.entries(groups)
    .map(([group, name]) => [`### ${text(name)}`, Object.keys(topics).filter((id) => topics[id].group === group).map(item).join('\n')].join('\n\n'))
    .join('\n\n');
};
