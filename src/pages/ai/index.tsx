import React, { Suspense, lazy } from 'react';
import { useLocale, type Locale } from '@shared/i18n';
import { SEO } from '@shared/seo';
import { LoadingSpinner } from '@shared/ui/LoadingSpinner';
import { MDXPageRenderer } from '@shared/mdx/MDXPageRenderer';

import meta from './meta.json';

// One entry for each language (Locale): a language without its entry does not
// pass the type check.
const BODY_MAP = {
  tr: lazy(() => import('./index.tr.mdx')),
  en: lazy(() => import('./index.en.mdx')),
} as const satisfies Record<Locale, unknown>;

/** The AI assistant: the chat, drawn from the page's text (index.<language>.mdx). */
const AIPage: React.FC = () => {
  const { locale } = useLocale();
  const seo = meta.seo[locale];
  const Body = BODY_MAP[locale];

  return (
    <>
      <SEO {...seo} path="/ai" />
      <Suspense fallback={<LoadingSpinner fullpage />}>
        <MDXPageRenderer content={Body} />
      </Suspense>
    </>
  );
};

export default AIPage;
