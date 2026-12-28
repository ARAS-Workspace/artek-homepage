// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 *  █████╗ ██████╗  █████╗ ███████╗
 * ██╔══██╗██╔══██╗██╔══██╗██╔════╝
 * ███████║██████╔╝███████║███████╗
 * ██╔══██║██╔══██╗██╔══██║╚════██║
 * ██║  ██║██║  ██║██║  ██║███████║
 * ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝
 *
 * Copyright (C) 2026 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of ARTEK Homepage.
 *
 * ARTEK Homepage is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import type { Locale } from '@shared/i18n';
import type { Schema } from '@shared/seo';
import seo from './seo.json';

// ============================================================================
// The business
// ----------------------------------------------------------------------------
// The identity file (seo.json) holds, in the block of each language, the
// facts of the business beside the fields every site has: the legal name,
// the e-mail address and the local business. The schemas read them here, in
// the language of the page.
// ============================================================================

const BUSINESS = seo satisfies Record<Locale, unknown>;

/** The facts of the business in a language: what a page's own schema needs of them too. */
export const business = (locale: Locale) => BUSINESS[locale];

/** The address of an image path, or the address as it is when it is one already. */
const absolute = (url: (path?: string) => string, path: string): string =>
  path.startsWith('/') ? url(path) : path;

/** The site's profiles, the ones its identity names. */
const profiles = (social: Record<string, string | null | undefined>): string[] =>
  Object.values(social).filter((profile): profile is string => Boolean(profile));

// ============================================================================
// The nodes of every page
// ============================================================================

export const organization: Schema = (context) => {
  const facts = BUSINESS[context.locale];
  const sameAs = profiles(context.site.social);
  return {
    '@type': 'Organization',
    '@id': context.id('organization'),
    name: context.site.name,
    legalName: facts.legalName,
    url: context.url(),
    logo: {
      '@type': 'ImageObject',
      url: absolute(context.url, context.site.logo),
    },
    description: context.site.description,
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'Customer Service',
      telephone: facts.localBusiness.telephone,
      email: facts.email,
      availableLanguage: ['Turkish', 'English'],
    },
    ...(sameAs.length > 0 && { sameAs }),
  };
};

export const localBusiness: Schema = (context) => {
  const facts = BUSINESS[context.locale];
  const data = facts.localBusiness;
  const sameAs = profiles(context.site.social);
  return {
    '@type': 'LocalBusiness',
    '@id': context.id('localbusiness'),
    name: context.site.name,
    description: context.site.description,
    url: context.url(),
    telephone: data.telephone,
    email: facts.email,
    priceRange: data.priceRange,
    image: absolute(context.url, data.image),
    address: {
      '@type': 'PostalAddress',
      streetAddress: data.address.street,
      addressLocality: data.address.city,
      addressRegion: data.address.region,
      postalCode: data.address.postalCode,
      addressCountry: data.address.country,
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: data.geo.latitude,
      longitude: data.geo.longitude,
    },
    openingHoursSpecification: data.openingHours.map((hours) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: hours.days,
      opens: hours.opens,
      closes: hours.closes,
    })),
    ...(sameAs.length > 0 && { sameAs }),
  };
};

/** The two nodes every page of the site carries. */
export const siteSchemas: readonly Schema[] = [organization, localBusiness];

// ============================================================================
// The site
// ----------------------------------------------------------------------------
// A search engine shows one name for a site, whichever language the page it
// lists is in, and reads it from the home page. So the site has the same name
// in both languages. The business keeps its name in each.
// ============================================================================

const SITE_NAME = BUSINESS.tr.name;
/** The other ways the site is written: its header, its English pages and its address. */
const OTHER_NAMES = ['ARTEK Ar-Ge İnovasyon', BUSINESS.en.name, 'artek.tc'];

/** The site, as a node another node is part of. */
export const webSiteRef: Schema = (context) => ({
  '@type': 'WebSite',
  '@id': context.id('website'),
  name: SITE_NAME,
  url: context.url(),
});

/** The site itself, for the home page. */
export const webSite: Schema = (context) => ({ ...webSiteRef(context), alternateName: OTHER_NAMES });
