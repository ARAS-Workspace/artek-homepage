import React, { useMemo } from 'react';
import { SEO, type Schema } from '@shared/seo';
import { Hero, type HeroContent } from './components/Hero';
import { Services, type ServicesContent } from './components/Services';
import { Faq, type FaqContent } from './components/Faq';
import { useLocale } from '@shared/i18n';
import { siteSchemas, webSite } from '@local/seo/schemas';

// Section content - TR
import heroContentTr from './data/sections/hero.tr.json';
import servicesContentTr from './data/sections/services.tr.json';
import faqContentTr from './data/sections/faq.tr.json';

// Section content - EN
import heroContentEn from './data/sections/hero.en.json';
import servicesContentEn from './data/sections/services.en.json';
import faqContentEn from './data/sections/faq.en.json';

// Styles
import './styles/main.scss';

const HERO_CONTENT_MAP: Record<'tr' | 'en', HeroContent> = {
  tr: heroContentTr as HeroContent,
  en: heroContentEn as HeroContent,
};

const SERVICES_CONTENT_MAP: Record<'tr' | 'en', ServicesContent> = {
  tr: servicesContentTr as ServicesContent,
  en: servicesContentEn as ServicesContent,
};

const FAQ_CONTENT_MAP: Record<'tr' | 'en', FaqContent> = {
  tr: faqContentTr as FaqContent,
  en: faqContentEn as FaqContent,
};

const HomePage: React.FC = () => {
  const { locale } = useLocale();

  // Get site config for current locale

  // Get sections content for current locale
  const heroContent = useMemo(() => HERO_CONTENT_MAP[locale], [locale]);
  const servicesContent = useMemo(() => SERVICES_CONTENT_MAP[locale], [locale]);
  const faqContent = useMemo(() => FAQ_CONTENT_MAP[locale], [locale]);

  // Page schemas — Organization & LocalBusiness come from the site's own
  // schemas (siteSchemas below): the SEO component adds nothing itself.
  const schemas = useMemo(() => {
    // 1. VideoObject Schema (Hero video)
    const videoObjectSchema: Schema = (context) => ({
      '@type': 'VideoObject',
      '@id': context.id('hero-video'),
      name: heroContent.title,
      description: heroContent.description,
      thumbnailUrl: context.url(heroContent.video.poster),
      contentUrl: context.url(heroContent.video.src),
      uploadDate: '2025-01-15T00:00:00Z',
      duration: 'PT9S', // 9 seconds
    });

    // 2. FAQPage Schema
    const faqPageSchema: Schema = () => ({
      '@type': 'FAQPage',
      mainEntity: faqContent.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    });

    return [...siteSchemas, webSite, videoObjectSchema, faqPageSchema];
  }, [heroContent, faqContent]);

  return (
    <>
      <SEO schemas={schemas} />
      <Hero content={heroContent} />
      <Services content={servicesContent} />
      <Faq content={faqContent} />
    </>
  );
};

export default HomePage;
