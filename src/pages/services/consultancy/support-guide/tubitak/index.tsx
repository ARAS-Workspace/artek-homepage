import React, { lazy } from 'react';
import type { Locale } from '@shared/i18n';
import { GuidePage } from '../_shared/components/GuidePage';

import questionsEn from './data/faq/en/data.json';
import questionsTr from './data/faq/tr/data.json';
import metaEn from './meta/en.json';
import metaTr from './meta/tr.json';

const QUESTIONS_MAP = { tr: questionsTr, en: questionsEn } satisfies Record<Locale, unknown>;
const META_MAP = { tr: metaTr, en: metaEn } satisfies Record<Locale, unknown>;
// The body in each language, loaded when the page is drawn in it. One entry
// for each language (Locale): a language without its entry does not pass
// the type check.
const CONTENT_MAP = {
  tr: lazy(() => import('./index.mdx')),
  en: lazy(() => import('./index.en.mdx')),
} as const satisfies Record<Locale, unknown>;

/** The support programs of TÜBİTAK for companies: which one fits a project, and what each one grants. */
const SupportGuideTubitak: React.FC = () => (
  <GuidePage page="tubitak" meta={META_MAP} content={CONTENT_MAP} questions={QUESTIONS_MAP} />
);

export default SupportGuideTubitak;
