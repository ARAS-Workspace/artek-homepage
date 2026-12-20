import React, { Suspense, lazy, useMemo } from 'react';
import { SEO, type Schema } from '@shared/seo';
import { MDXPageRenderer } from '@shared/mdx/MDXPageRenderer';
import { LoadingSpinner } from '@shared/ui/LoadingSpinner';


import './style.scss';

import seoConfigTr from './data/seo/tr/data.json';
import seoConfigEn from './data/seo/en/data.json';

import { useLocale, type Locale } from '@shared/i18n';
import { siteSchemas, webSiteRef } from '@local/seo/schemas';
import { createBreadcrumbSchema } from '../../../_data/schemas';

// The page's own address: the structured data names it.
const PATH = '/services/consultancy/centers/statistics/rd-centers';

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

const CentersStatisticsRDCenters: React.FC = () => {
  const { locale } = useLocale();

  // Get content for current locale
  const Content = CONTENT_MAP[locale];

  // SEO configuration
  const seoConfig = useMemo(
    () => ({
      ...(SEO_MAP[locale] || SEO_MAP.tr),
    }),
    [locale]
  );

  // Page-specific schemas
  const schemas = useMemo(() => {
    const breadcrumbListSchema = createBreadcrumbSchema([
      {
        name: { tr: 'Ar-Ge Merkezleri', en: 'R&D Centers' },
        path: '/services/consultancy/centers/statistics/rd-centers',
      },
    ]);
    const webPageSchema: Schema = (context) => ({
      '@type': 'WebPage',
      name: locale === 'tr' ? 'Ar-Ge Merkezleri İstatistikleri' : 'R&D Centers Statistics',
      description: seoConfig.description,
      url: context.url(PATH),
      isPartOf: webSiteRef(context),
      about: {
        '@type': 'Thing',
        name: locale === 'tr' ? 'İstatistikler' : 'Statistics',
      },
    });
    const datasetSchema: Schema = (context) => ({
      '@type': 'Dataset',
      name:
        locale === 'tr'
          ? 'Türkiye Ar-Ge Merkezleri İstatistikleri'
          : 'Turkey R&D Centers Statistics',
      description:
        locale === 'tr'
          ? 'T.C. Sanayi ve Teknoloji Bakanlığı resmi verilerine dayanan Ar-Ge merkezleri istatistikleri. Personel, proje, patent, sektörel ve bölgesel dağılım analizleri.'
          : 'R&D centers statistics based on official data from the Republic of Turkey Ministry of Industry and Technology. Personnel, project, patent, sectoral and regional distribution analyses.',
      creator: {
        '@type': 'Organization',
        name:
          locale === 'tr'
            ? 'T.C. Sanayi ve Teknoloji Bakanlığı'
            : 'Republic of Turkey Ministry of Industry and Technology',
        url: 'https://www.sanayi.gov.tr',
      },
      publisher: {
        '@type': 'Organization',
        '@id': context.id('organization'),
        name: context.site.name,
      },
      license: 'https://creativecommons.org/licenses/by/4.0/',
      temporalCoverage: '2024',
      spatialCoverage: locale === 'tr' ? 'Türkiye' : 'Turkey',
    });
    return [
      ...siteSchemas,
      breadcrumbListSchema,
      webPageSchema,
      datasetSchema,
    ];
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

export default CentersStatisticsRDCenters;
