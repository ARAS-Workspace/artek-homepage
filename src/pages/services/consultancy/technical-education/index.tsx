// noinspection DuplicatedCode

import React, { Suspense, lazy, useMemo } from 'react';
import { SEO, type Schema } from '@shared/seo';
import { MDXPageRenderer } from '@shared/mdx/MDXPageRenderer';
import { LoadingSpinner } from '@shared/ui/LoadingSpinner';

import './style.scss';

import seoConfigTr from './data/seo/tr/data.json';
import seoConfigEn from './data/seo/en/data.json';


import { useLocale, type Locale } from '@shared/i18n';
import { siteSchemas, webSiteRef } from '@local/seo/schemas';

import { createBreadcrumbSchema, createProfessionalServiceSchema } from '../_data/schemas';
import type { SimpleFaqItem } from '@local/ui/SimpleFaq';
import faqContentTr from './data/faq/tr/data.json';
import faqContentEn from './data/faq/en/data.json';

// The page's own address: the structured data names it.
const PATH = '/services/consultancy/technical-education';

const SEO_MAP = {
  tr: seoConfigTr,
  en: seoConfigEn,
};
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

  const seoConfig = useMemo(
    () => ({
      ...(SEO_MAP[locale] || SEO_MAP.tr),
    }),
    [locale]
  );

  const schemas = useMemo(() => {
    const breadcrumbListSchema = createBreadcrumbSchema([
      {
        name: { tr: 'Teknik Eğitim', en: 'Technical Education' },
        path: '/services/consultancy/technical-education',
      },
    ]);
    const webPageSchema: Schema = (context) => ({
      '@type': 'WebPage',
      name: seoConfig.title,
      description: seoConfig.description,
      url: context.url(PATH),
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
  }, [faqContent, locale, seoConfig.description]);

  return (
    <>
      <SEO {...seoConfig} schemas={schemas} />
      <Suspense fallback={<LoadingSpinner fullpage />}>
        <MDXPageRenderer content={Content} />
      </Suspense>
    </>
  );
};

export default TechnicalEducation;
