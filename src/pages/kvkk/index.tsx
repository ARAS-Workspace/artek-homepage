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

// The page's own address: the structured data names it.
const PATH = '/kvkk';

const META_MAP = { tr: metaTr, en: metaEn } satisfies Record<Locale, unknown>;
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

  const { seo } = META_MAP[locale];

  const schemas = useMemo(() => {
    const webPageSchema: Schema = (context) => ({
      '@type': 'WebPage',
      name: seo.title,
      description: seo.description,
      url: context.page(PATH),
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
  }, [locale, seo.description]);

  return (
    <>
      <SEO {...seo} schemas={schemas} />
      <Suspense fallback={<LoadingSpinner fullpage />}>
        <MDXPageRenderer content={Content} />
      </Suspense>
    </>
  );
};

export default KVKK;
