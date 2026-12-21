// SPDX-License-Identifier: AGPL-3.0-or-later
import { createContext, useContext } from 'react';
import type { PageId, Source } from '../data';

/** What the parts of a page of the guide read of it: its name and its sources. */
export interface GuideContext {
  page: PageId;
  sources: Source[];
}

const Context = createContext<GuideContext | null>(null);

export const GuideProvider = Context.Provider;

export function useGuide(): GuideContext {
  const guide = useContext(Context);
  if (guide === null) throw new Error('support-guide: a part of the guide is drawn outside GuidePage');
  return guide;
}
