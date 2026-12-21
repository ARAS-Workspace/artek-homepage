import React, { lazy } from 'react';
import type { Locale } from '@shared/i18n';
import { GuidePage } from '../_shared/components/GuidePage';

import metaEn from './meta/en.json';
import metaTr from './meta/tr.json';

const META_MAP = { tr: metaTr, en: metaEn } satisfies Record<Locale, unknown>;
// The body in each language, loaded when the page is drawn in it. One entry
// for each language (Locale): a language without its entry does not pass
// the type check.
const CONTENT_MAP = {
  tr: lazy(() => import('./index.mdx')),
  en: lazy(() => import('./index.en.mdx')),
} as const satisfies Record<Locale, unknown>;

/** The overview of the support guide: its topics by what a visitor sets out to do. */
const SupportGuideHome: React.FC = () => <GuidePage page="home" meta={META_MAP} content={CONTENT_MAP} />;

export default SupportGuideHome;
