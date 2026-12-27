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

/** One list item: the name, the title and the links. The portrait is left out. */
export const TeamMember: RuleFn = ({ name, title, links }) => {
  const given = (typeof links === 'object' ? links.value : []) as { text?: unknown; url?: unknown }[] | undefined;
  if (!Array.isArray(given) || given.some((link) => typeof link?.text !== 'string' || typeof link.url !== 'string')) {
    throw new Error('TeamMember: its links are not a list written in the body, each with a text and a url');
  }
  const head = [typeof name === 'string' && `**${name}**`, title].filter((part) => typeof part === 'string').join(' — ');
  return [`- ${head}`, ...given.map(({ text, url }) => `[${text}](${url})`)].join(' · ');
};
