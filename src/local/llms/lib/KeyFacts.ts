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

/**
 * The values at the head of a topic, one list item each. They stand on tags
 * inside this one, which the generator hands over as they are: a value that is
 * not written out stops the run here.
 */
export const KeyFacts: RuleFn = (_props, node, context) =>
  (node.children as { name?: string; attributes: { name: string; value: string }[] }[])
    .filter(({ name }) => name === 'KeyFact')
    .map(({ attributes }) => {
      const given = Object.fromEntries(attributes.map((attribute) => [attribute.name, attribute.value]));
      for (const name of ['label', 'value', 'note', 'of']) {
        if (typeof given[name] !== 'string') throw new Error(`KeyFact: its ${name} is not a text written in the body`);
      }
      const { label, value, note, of } = given;
      return `- **${label}:** ${value}. ${note}. ${guideOf(context).numbers(of)}`;
    })
    .join('\n');
