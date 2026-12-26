import React, { lazy } from 'react';
import type { Locale } from '@shared/i18n';
import { GuidePage } from '../_shared/components/GuidePage';

import questionsEn from './data/faq/data.en.json';
import questionsTr from './data/faq/data.tr.json';
import meta from './meta.json';

const QUESTIONS_MAP = { tr: questionsTr, en: questionsEn } satisfies Record<Locale, unknown>;
// The body in each language, loaded when the page is drawn in it. One entry
// for each language (Locale): a language without its entry does not pass
// the type check.
const CONTENT_MAP = {
  tr: lazy(() => import('./index.tr.mdx')),
  en: lazy(() => import('./index.en.mdx')),
} as const satisfies Record<Locale, unknown>;

/** The export support of the Ministry of Trade: for goods, services and e-export, what each covers and pays. */
const SupportGuideExport: React.FC = () => (
  <GuidePage page="export" meta={meta} content={CONTENT_MAP} questions={QUESTIONS_MAP} />
);

export default SupportGuideExport;
