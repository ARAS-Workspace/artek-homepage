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

/** The technology development zones of Law No. 4691: which tax and premium rules meet in one project. */
const SupportGuideZones: React.FC = () => <GuidePage page="technology-development-zones" meta={META_MAP} content={CONTENT_MAP} />;

export default SupportGuideZones;
