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

import type { SimpleFaqItem } from '@local/ui/SimpleFaq';
import faqContentTr from './data/faq/tr/data.json';
import faqContentEn from './data/faq/en/data.json';
import surveyDesignTr from './data/survey-design/tr/questions.json';
import surveyDesignEn from './data/survey-design/en/questions.json';
import surveyRdTr from './data/survey-rd/tr/questions.json';
import surveyRdEn from './data/survey-rd/en/questions.json';
import {
  createBreadcrumbSchema,
  createProfessionalServiceSchema,
} from '../../_data/schemas';

// The page's own address: the structured data names it.
const PATH = '/services/consultancy/centers/setup';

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
const SURVEY_DESIGN_MAP: Record<'tr' | 'en', string[]> = {
  tr: surveyDesignTr as string[],
  en: surveyDesignEn as string[],
};
const SURVEY_RD_MAP: Record<'tr' | 'en', string[]> = {
  tr: surveyRdTr as string[],
  en: surveyRdEn as string[],
};
const CentersSetup: React.FC = () => {
  const { locale } = useLocale();

  const faqContent = useMemo(() => FAQ_CONTENT_MAP[locale], [locale]);
  const surveyDesignContent = useMemo(
    () => SURVEY_DESIGN_MAP[locale].map((q) => ({ criteria: q })),
    [locale]
  );
  const surveyRdContent = useMemo(
    () => SURVEY_RD_MAP[locale].map((q) => ({ criteria: q })),
    [locale]
  );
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
        name: { tr: 'Merkez Kurulum Danışmanlığı', en: 'Center Setup Consultancy' },
        path: '/services/consultancy/centers/setup',
      },
    ]);
    const webPageSchema: Schema = (context) => ({
      '@type': 'WebPage',
      name:
        locale === 'tr'
          ? 'Ar-Ge ve Tasarım Merkezi Kurulum Danışmanlığı'
          : 'R&D and Design Center Setup Consultancy',
      description: seoConfig.description,
      url: context.url(PATH),
      isPartOf: webSiteRef(context),
      about: {
        '@type': 'Thing',
        name: locale === 'tr' ? 'Merkez Kurulum Danışmanlığı' : 'Center Setup Consultancy',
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
  }, [
    faqContent,
    surveyDesignContent,
    surveyRdContent,
    locale,
    seoConfig.description,
  ]);
  return (
    <>
      <SEO {...seoConfig} schemas={schemas} />
      <Suspense fallback={<LoadingSpinner fullpage />}>
        <MDXPageRenderer content={Content} />
      </Suspense>
    </>
  );
};

export default CentersSetup;
