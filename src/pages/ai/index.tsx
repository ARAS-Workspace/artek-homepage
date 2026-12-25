import React, { Suspense, lazy } from 'react';
import { useLocale, type Locale } from '@shared/i18n';
import { SEO } from '@shared/seo';
import { LoadingSpinner } from '@shared/ui/LoadingSpinner';
import { MDXPageRenderer } from '@shared/mdx/MDXPageRenderer';

import metaEn from './meta/en.json';
import metaTr from './meta/tr.json';

// One entry for each language (Locale): a language without its entry does not
// pass the type check.
const META_MAP = { tr: metaTr, en: metaEn } satisfies Record<Locale, unknown>;
const BODY_MAP = {
  tr: lazy(() => import('./index.mdx')),
  en: lazy(() => import('./index.en.mdx')),
} as const satisfies Record<Locale, unknown>;

/** The AI assistant: the chat, drawn from the page's text (index.mdx). */
const AIPage: React.FC = () => {
  const { locale } = useLocale();
  const meta = META_MAP[locale];
  const Body = BODY_MAP[locale];

  return (
    <>
      <SEO {...meta.seo} path="/ai" />
      <Suspense fallback={<LoadingSpinner fullpage />}>
        <MDXPageRenderer content={Body} />
      </Suspense>
    </>
  );
};

export default AIPage;
