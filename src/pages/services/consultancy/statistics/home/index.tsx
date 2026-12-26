import React, { Suspense, lazy, useMemo } from 'react';
import { SEO, type Schema } from '@shared/seo';
import { MDXPageRenderer } from '@shared/mdx/MDXPageRenderer';
import { LoadingSpinner } from '@shared/ui/LoadingSpinner';
import { useLocale, type Locale } from '@shared/i18n';
import { siteSchemas, webSiteRef } from '@local/seo/schemas';
import { createBreadcrumbSchema, STATISTICS_STEP } from '../../_data/schemas';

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

/** The overview of the statistics: the step above the pages of the two kinds of centre. */
const CentersStatisticsHome: React.FC = () => {
  const { locale } = useLocale();
  const Content = CONTENT_MAP[locale];
  const { seo } = META_MAP[locale];

  const schemas = useMemo(() => {
    const webPageSchema: Schema = (context) => ({
      '@type': 'CollectionPage',
      name: seo.title,
      description: seo.description,
      url: context.page(STATISTICS_STEP.path),
      isPartOf: webSiteRef(context),
      about: { '@type': 'Thing', name: STATISTICS_STEP.name[locale] },
    });
    return [...siteSchemas, createBreadcrumbSchema([STATISTICS_STEP]), webPageSchema];
  }, [locale, seo]);

  return (
    <>
      <SEO {...seo} schemas={schemas} />
      <Suspense fallback={<LoadingSpinner fullpage />}>
        <MDXPageRenderer content={Content} />
      </Suspense>
    </>
  );
};

export default CentersStatisticsHome;
