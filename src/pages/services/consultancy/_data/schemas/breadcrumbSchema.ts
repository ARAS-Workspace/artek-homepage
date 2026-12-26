import type { Locale } from '@shared/i18n';
import type { Schema } from '@shared/seo';

export interface BreadcrumbItem {
  name: Record<Locale, string>;
  path: string;
}

// Only routable paths belong here: '/services' is not a real route (it would
// land on the error page), so the trail goes straight from home to consultancy.
export const CONSULTANCY_BREADCRUMB_BASE: BreadcrumbItem[] = [
  { name: { tr: 'Ana Sayfa', en: 'Home' }, path: '/' },
  { name: { tr: 'Danışmanlık', en: 'Consultancy' }, path: '/services/consultancy' },
];

/** The step of the statistics: their overview, above the pages of the two kinds of centre. */
export const STATISTICS_STEP: BreadcrumbItem = {
  name: { tr: 'İstatistikler', en: 'Statistics' },
  path: '/services/consultancy/statistics',
};

/** The step of the support guide: its overview, above the pages of its topics. */
export const GUIDE_STEP: BreadcrumbItem = {
  name: { tr: 'Destek Rehberi', en: 'Support Guide' },
  path: '/services/consultancy/support-guide',
};

export const createBreadcrumbSchema =
  (additionalItems: BreadcrumbItem[] = []): Schema =>
  (context) => {
    const allItems = [...CONSULTANCY_BREADCRUMB_BASE, ...additionalItems];

    return {
      '@type': 'BreadcrumbList',
      itemListElement: allItems.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.name[context.locale],
        item: context.page(item.path),
      })),
    };
  };
