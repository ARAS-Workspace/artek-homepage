// SPDX-License-Identifier: AGPL-3.0-or-later
import type { Locale } from '@shared/i18n';
import { GUIDE_STEP } from '../../../_data/schemas';
import provisionsFile from './provisions.json';
import sourcesFile from './sources.json';
import topicsFile from './topics.json';

/**
 * The data of the support guide, in three files.
 *
 * topics.json holds the topics in the order the guide lists them: the group a
 * topic stands in, the goals it serves, its name and what it covers. A topic
 * with a date (asOf) has a page. One without a date is listed and leads
 * nowhere yet.
 *
 * sources.json holds every official source once, and for each page the ones
 * it rests on, in the order of their numbers. A page is named by its folder.
 *
 * provisions.json holds the sentences of the laws and regulations the pages
 * quote: the words of the source as they stand there, and their translation.
 */

/** A text of the guide in every language. A text one language lacks does not pass the type check. */
type Text = Record<Locale, string>;

/** The text in a language. */
export const textIn = (text: Text, locale: Locale): string => text[locale];

// ── Topics ───────────────────────────────────────────────────────────────────

/** What a visitor sets out to do, in the order the overview asks. */
export const GOALS = ['develop', 'establish', 'invest', 'export'] as const;
export type Goal = (typeof GOALS)[number];

export type TopicId = keyof typeof topicsFile.topics;
export type GroupId = keyof typeof topicsFile.groups;
/** A page of the guide by the name of its folder: the overview, or a topic. */
export type PageId = 'home' | TopicId;

interface Topic {
  group: string;
  goals: string[];
  asOf?: string;
  name: Text;
  covers: Text;
}

const TOPICS: Record<TopicId, Topic> = topicsFile.topics;
const isTopic = (name: string): name is TopicId => Object.hasOwn(TOPICS, name);

export const TOPIC_IDS = Object.keys(TOPICS).filter(isTopic);
export const GROUP_IDS = Object.keys(topicsFile.groups) as GroupId[];

export const topicOf = (id: TopicId): Topic => TOPICS[id];
export const groupName = (id: GroupId, locale: Locale): string => textIn(topicsFile.groups[id], locale);

/** The topics a list in an MDX body names, by their ids with a space between. */
export function topicsIn(list: string): TopicId[] {
  return list.split(' ').map((name) => {
    if (!isTopic(name)) throw new Error(`support-guide: topics.json holds no topic ${name}`);
    return name;
  });
}

/** The address of a page of the guide. */
export const pathOf = (page: PageId): string => (page === 'home' ? GUIDE_STEP.path : `${GUIDE_STEP.path}/${page}`);

/** The day a page is of, as the page writes it. */
export function dateOf(page: PageId, locale: Locale): string {
  const asOf = page === 'home' ? topicsFile.overview.asOf : TOPICS[page].asOf;
  if (!asOf) throw new Error(`support-guide: topics.json gives ${page} no date`);
  return new Date(asOf).toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'UTC' });
}

// ── Sources ──────────────────────────────────────────────────────────────────

interface SourceEntry {
  group: string;
  publisher: Text;
  title: Text;
  url: string;
}

/** A source as a page shows it: with the number the page gives it. */
export interface Source {
  id: string;
  number: number;
  group: string;
  publisher: string;
  title: string;
  url: string;
}

const SOURCES: Record<string, SourceEntry | undefined> = sourcesFile.sources;
const SOURCES_OF: Record<string, string[] | undefined> = sourcesFile.pages;

/** The sources of a page, in the order of their numbers. */
export const sourcesOf = (page: PageId, locale: Locale): Source[] =>
  (SOURCES_OF[page] ?? []).map((id, index) => {
    const source = SOURCES[id];
    if (!source) throw new Error(`support-guide: sources.json lists ${id} for ${page} and holds no such source`);
    return {
      id,
      number: index + 1,
      group: source.group,
      publisher: textIn(source.publisher, locale),
      title: textIn(source.title, locale),
      url: source.url,
    };
  });

/** The groups of the sources, each with the ones of a page that stand in it. */
export const groupedSources = (sources: Source[], locale: Locale): { name: string; sources: Source[] }[] =>
  Object.entries(sourcesFile.groups)
    .map(([group, name]) => ({ name: textIn(name, locale), sources: sources.filter((source) => source.group === group) }))
    .filter((group) => group.sources.length > 0);

// ── Provisions ───────────────────────────────────────────────────────────────

interface ProvisionEntry {
  /** The id of its source in sources.json. */
  source: string;
  /** The law or the regulation, and the article. */
  where: Text;
  /** The words of the source, in Turkish, letter for letter. */
  quote: string;
  /** Set when the sentence of the source begins before the words, or goes on after them. */
  before?: boolean;
  after?: boolean;
  /** What they say in English. */
  translation: string;
}

const PROVISIONS: Record<string, ProvisionEntry | undefined> = provisionsFile;

export function provisionOf(id: string): ProvisionEntry {
  const provision = PROVISIONS[id];
  if (!provision) throw new Error(`support-guide: provisions.json holds no provision ${id}`);
  return provision;
}
