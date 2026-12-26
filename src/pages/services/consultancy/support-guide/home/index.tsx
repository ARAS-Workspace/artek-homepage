import React, { lazy } from 'react';
import type { Locale } from '@shared/i18n';
import { GuidePage } from '../_shared/components/GuidePage';

import meta from './meta.json';

// The body in each language, loaded when the page is drawn in it. One entry
// for each language (Locale): a language without its entry does not pass
// the type check.
const CONTENT_MAP = {
  tr: lazy(() => import('./index.tr.mdx')),
  en: lazy(() => import('./index.en.mdx')),
} as const satisfies Record<Locale, unknown>;

/** The overview of the support guide: its topics by what a visitor sets out to do. */
const SupportGuideHome: React.FC = () => <GuidePage page="home" meta={meta} content={CONTENT_MAP} />;

export default SupportGuideHome;
