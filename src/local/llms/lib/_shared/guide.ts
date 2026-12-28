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

import { existsSync } from 'node:fs';
import path from 'node:path';

import type { RuleContext } from '@tools/agentic-data-builder/lib/types.js';

import { inLanguage } from './language.ts';
import { read } from './read.ts';

/**
 * The support guide draws its topics and its sources from the data beside its
 * pages (support-guide/_shared/data). A page is named by its folder there. A
 * source or a topic the data does not hold stops the run.
 */
interface GuideText { tr: string; en: string }
interface GuideTopics {
  overview: { asOf: string };
  groups: Record<string, GuideText>;
  topics: Record<string, { group: string; asOf?: string; name: GuideText; covers: GuideText }>;
}
interface GuideProvision { source: string; where: GuideText; quote: string; translation: string; before?: boolean; after?: boolean }
interface GuideQuestion { question: string; provision: string; answer: string }
interface GuideSources {
  groups: Record<string, GuideText>;
  sources: Record<string, { group: string; publisher: GuideText; title: GuideText; url: string }>;
  pages: Record<string, string[]>;
}

export const GUIDE = '/services/consultancy/support-guide';

export function guideOf(context: RuleContext) {
  if (!context.sourceDir) throw new Error('support guide: the rule is given no page folder');
  const page = path.basename(context.sourceDir);
  const file = (name: string) => path.resolve(context.sourceDir ?? '', '../_shared/data', name);
  const { overview, groups, topics } = read<GuideTopics>(file('topics.json'));
  const given = read<GuideSources>(file('sources.json'));
  const text = (texts: GuideText) => inLanguage(texts, context);
  const listed = given.pages[page] ?? [];
  /** The numbers of the sources an attribute names. */
  const numbers = (of: unknown) =>
    String(of)
      .split(' ')
      .map((id) => {
        if (!listed.includes(id)) throw new Error(`support guide: ${page} cites ${id}, which sources.json does not list for it`);
        return `[${listed.indexOf(id) + 1}]`;
      })
      .join(' ');
  const provisions = read<Record<string, GuideProvision>>(file('provisions.json'));
  const provisionOf = (id: string) => {
    if (!provisions[id]) throw new Error(`support guide: provisions.json holds no provision ${id}`);
    return provisions[id];
  };
  /** A topic as a list item: a link once it has a page. */
  const item = (id: string) => {
    const topic = topics[id];
    if (!topic) throw new Error(`support guide: topics.json holds no topic ${id}`);
    if (topic.asOf && !existsSync(path.resolve(context.sourceDir ?? '', '..', id))) throw new Error(`support guide: topics.json gives ${id} a date, and it has no page`);
    const name = topic.asOf ? `[${text(topic.name)}](${GUIDE}/${id})` : text(topic.name);
    return `- ${name}: ${text(topic.covers)}`;
  };
  const asOf = page === 'home' ? overview.asOf : topics[page]?.asOf;
  return { page, asOf, groups, topics, given, listed, text, numbers, item, provisionOf };
}

/** The nodes inside a component of the guide as Markdown. A kind of node it does not know stops the run. */
export const inside = (nodes: object[], context: RuleContext): string =>
  nodes
    .map((given) => {
      const node = given as { type: string; value?: string; url?: string; name?: string; children?: object[]; attributes?: { name: string; value: string }[] };
      const text = () => inside(node.children ?? [], context);
      if (node.type === 'text') return node.value;
      if (node.type === 'paragraph') return `${text()}\n\n`;
      if (node.type === 'strong') return `**${text()}**`;
      if (node.type === 'emphasis') return `_${text()}_`;
      if (node.type === 'link') return `[${text()}](${node.url})`;
      if (node.name === 'Cite') return guideOf(context).numbers(node.attributes?.find(({ name }) => name === 'of')?.value);
      throw new Error(`support guide: no rule for ${node.name ?? node.type} inside a component`);
    })
    .join('');

/**
 * What a calculator of the guide says under its result: the bounds of what it
 * works out. `folder` is the calculator's, from the folder of the page.
 */
export const cautionOf = (context: RuleContext, folder: string) =>
  read<{ caution: string }>(path.resolve(context.sourceDir ?? '', folder, `lang.${context.locale}.json`)).caution;

/** The questions of a page of the guide, read from the folder the page takes them from. */
export const questionsOf = (context: RuleContext) =>
  read<GuideQuestion[]>(path.join(context.sourceDir ?? '', 'data/faq', `data.${context.locale}.json`));
