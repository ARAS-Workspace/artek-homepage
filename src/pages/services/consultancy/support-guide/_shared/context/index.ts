// SPDX-License-Identifier: AGPL-3.0-or-later
import { createContext, useContext } from 'react';
import type { PageId, Source } from '../data';

/** A question of a page, the provision its answer rests on (provisions.json), and what the provision means. */
export interface GuideQuestion {
  question: string;
  provision: string;
  answer: string;
}

/** What the parts of a page of the guide read of it: its name, its sources and its questions. */
export interface GuideContext {
  page: PageId;
  sources: Source[];
  questions: GuideQuestion[];
}

const Context = createContext<GuideContext | null>(null);

export const GuideProvider = Context.Provider;

export function useGuide(): GuideContext {
  const guide = useContext(Context);
  if (guide === null) throw new Error('support-guide: a part of the guide is drawn outside GuidePage');
  return guide;
}
