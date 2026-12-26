// noinspection DuplicatedCode

import React, { Suspense, lazy, useMemo } from 'react';
import { SEO, type Schema } from '@shared/seo';
import { MDXPageRenderer } from '@shared/mdx/MDXPageRenderer';
import { LoadingSpinner } from '@shared/ui/LoadingSpinner';

import './style.scss';

import metaEn from './meta/en.json';
import metaTr from './meta/tr.json';


import { useLocale, type Locale } from '@shared/i18n';
import { siteSchemas, webSiteRef } from '@local/seo/schemas';

import { createBreadcrumbSchema, createProfessionalServiceSchema } from '../_data/schemas';
import type { SimpleFaqItem } from '@local/ui/SimpleFaq';
import faqContentTr from './data/faq/tr/data.json';
import faqContentEn from './data/faq/en/data.json';

// The page's own address: the structured data names it.
const PATH = '/services/consultancy/technical-education';

const META_MAP = { tr: metaTr, en: metaEn } satisfies Record<Locale, unknown>;
// The body in each language, loaded when the page is drawn in it. One entry
// for each language (Locale): a language without its entry does not pass
// the type check.
const CONTENT_MAP = {
  tr: lazy(() => import('./index.mdx')),
  en: lazy(() => import('./index.en.mdx')),
} as const satisfies Record<Locale, unknown>;
const FAQ_CONTENT_MAP: Record<'tr' | 'en', SimpleFaqItem[]> = {
  tr: faqContentTr as SimpleFaqItem[],
  en: faqContentEn as SimpleFaqItem[],
};
const TechnicalEducation: React.FC = () => {
  const { locale } = useLocale();

  const faqContent = useMemo(() => FAQ_CONTENT_MAP[locale], [locale]);
  const Content = CONTENT_MAP[locale];

  const { seo } = META_MAP[locale];

  const schemas = useMemo(() => {
    const breadcrumbListSchema = createBreadcrumbSchema([
      {
        name: { tr: 'Teknik Eğitim', en: 'Technical Education' },
        path: '/services/consultancy/technical-education',
      },
    ]);
    const webPageSchema: Schema = (context) => ({
      '@type': 'WebPage',
      name: seo.title,
      description: seo.description,
      url: context.page(PATH),
      isPartOf: webSiteRef(context),
      about: {
        '@type': 'Thing',
        name: locale === 'tr' ? 'Teknik Danışmanlık' : 'Technical Consultancy',
      },
    });
    const professionalServiceSchema = createProfessionalServiceSchema();
    const faqPageSchema: Schema = () => ({
      '@type': 'FAQPage',
      mainEntity: faqContent.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    });
    return [
      ...siteSchemas,
      breadcrumbListSchema,
      webPageSchema,
      professionalServiceSchema,
      faqPageSchema,
    ];
  }, [faqContent, locale, seo.description]);

  return (
    <>
      <SEO {...seo} schemas={schemas} />
      <Suspense fallback={<LoadingSpinner fullpage />}>
        <MDXPageRenderer content={Content} />
      </Suspense>
    </>
  );
};

export default TechnicalEducation;
