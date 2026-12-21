// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { Suspense, useMemo } from 'react';

import { useLocale, type Locale } from '@shared/i18n';
import { MDXPageRenderer } from '@shared/mdx/MDXPageRenderer';
import { SEO, type Schema } from '@shared/seo';
import { LoadingSpinner } from '@shared/ui/LoadingSpinner';
import { siteSchemas, webSiteRef } from '@local/seo/schemas';
import { createBreadcrumbSchema, GUIDE_STEP, type BreadcrumbItem } from '../../../../_data/schemas';
import { GuideProvider } from '../../context';
import { pathOf, sourcesOf, topicOf, type PageId } from '../../data';

interface GuidePageProps {
  /** The name of the page's folder. */
  page: PageId;
  meta: Record<Locale, { seo: { title: string; description: string } }>;
  /** The body in each language, loaded when the page is drawn in it. */
  content: Record<Locale, React.ComponentType>;
}

/** The steps from the consultancy page to this one, for the structured data. */
function stepsTo(page: PageId): BreadcrumbItem[] {
  if (page === 'home') return [GUIDE_STEP];
  return [GUIDE_STEP, { name: topicOf(page).name, path: pathOf(page) }];
}

/** A page of the support guide: its head, and its body with the sources it rests on at hand. */
const GuidePage: React.FC<GuidePageProps> = ({ page, meta, content }) => {
  const { locale } = useLocale();
  const Content = content[locale];
  const { seo } = meta[locale];

  const guide = useMemo(() => ({ page, sources: sourcesOf(page, locale) }), [page, locale]);
  const schemas = useMemo(() => {
    const steps = stepsTo(page);
    const webPageSchema: Schema = (context) => ({
      '@type': page === 'home' ? 'CollectionPage' : 'WebPage',
      name: seo.title,
      description: seo.description,
      url: context.url(pathOf(page)),
      isPartOf: webSiteRef(context),
      about: { '@type': 'Thing', name: steps[steps.length - 1].name[locale] },
    });
    return [...siteSchemas, createBreadcrumbSchema(steps), webPageSchema];
  }, [page, locale, seo]);

  return (
    <>
      <SEO {...seo} schemas={schemas} />
      <Suspense fallback={<LoadingSpinner fullpage />}>
        <GuideProvider value={guide}>
          <MDXPageRenderer content={Content} />
        </GuideProvider>
      </Suspense>
    </>
  );
};

export default GuidePage;
