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

// The page's own address: the structured data names it.
const PATH = '/kvkk';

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
const KVKK: React.FC = () => {
  const { locale } = useLocale();

  const Content = CONTENT_MAP[locale];

  const seoConfig = useMemo(
    () => ({
      ...(SEO_MAP[locale] || SEO_MAP.tr),
    }),
    [locale]
  );

  const schemas = useMemo(() => {
    const webPageSchema: Schema = (context) => ({
      '@type': 'WebPage',
      name: seoConfig.title,
      description: seoConfig.description,
      url: context.url(PATH),
      isPartOf: webSiteRef(context),
      about: {
        '@type': 'Thing',
        name:
          locale === 'tr'
            ? 'Kişisel Verilerin İşlenmesine İlişkin Aydınlatma Metni'
            : 'Privacy Notice on the Processing of Personal Data',
      },
    });
    return [...siteSchemas, webPageSchema];
  }, [locale, seoConfig.description]);

  return (
    <>
      <SEO {...seoConfig} schemas={schemas} />
      <Suspense fallback={<LoadingSpinner fullpage />}>
        <MDXPageRenderer content={Content} />
      </Suspense>
    </>
  );
};

export default KVKK;
