// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 *  █████╗ ██████╗  █████╗ ███████╗
 * ██╔══██╗██╔══██╗██╔══██╗██╔════╝
 * ███████║██████╔╝███████║███████╗
 * ██╔══██║██╔══██╗██╔══██║╚════██║
 * ██║  ██║██║  ██║██║  ██║███████║
 * ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝
 *
 * Copyright (C) 2025 Rıza Emre ARAS <r.emrearas@proton.me>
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

import type { SideNavContent } from '@local/layout/HeaderGlobals';
import { labelled, type MenuEntry } from '@local/nav';
import type { Locale } from '@shared/i18n';
import en from './lang/en.json';
import tr from './lang/tr.json';

// The texts of the menu, one file for each language.
const lang = { en, tr } satisfies Record<Locale, unknown>;

/**
 * The menu at the side of the consultancy pages, in the order it is drawn. A
 * label is named by its key in the texts. A page joins the menu with a line
 * here and its label in both languages. A group without defaultExpanded is open
 * on its own pages and folded on the others.
 */
const MENU: MenuEntry<keyof typeof tr>[] = [
  { label: 'intro', href: '/services/consultancy' },
  {
    label: 'services',
    defaultExpanded: true,
    children: [
      { label: 'setup', href: '/services/consultancy/center-setup' },
      { label: 'project', href: '/services/consultancy/project' },
      { label: 'education', href: '/services/consultancy/technical-education' },
    ],
  },
  {
    label: 'guide',
    defaultExpanded: true,
    children: [
      { label: 'guideOverview', href: '/services/consultancy/support-guide' },
      { label: 'guideRdCenters', href: '/services/consultancy/support-guide/rd-centers' },
      { label: 'guideDesignCenters', href: '/services/consultancy/support-guide/design-centers' },
      { label: 'guideZones', href: '/services/consultancy/support-guide/technology-development-zones' },
      { label: 'guideTekmer', href: '/services/consultancy/support-guide/tekmer' },
      { label: 'guideTubitak', href: '/services/consultancy/support-guide/tubitak' },
      { label: 'guideKosgeb', href: '/services/consultancy/support-guide/kosgeb' },
      { label: 'guideTuseb', href: '/services/consultancy/support-guide/tuseb' },
      { label: 'guideUdham', href: '/services/consultancy/support-guide/udham' },
      { label: 'guideInternationalPrograms', href: '/services/consultancy/support-guide/international-programs' },
      { label: 'guideInvestmentIncentives', href: '/services/consultancy/support-guide/investment-incentives' },
      { label: 'guideDigitalTransformation', href: '/services/consultancy/support-guide/digital-transformation' },
      { label: 'guideExport', href: '/services/consultancy/support-guide/export' },
      { label: 'guideDevelopmentAgencies', href: '/services/consultancy/support-guide/development-agencies' },
      { label: 'guideIpard', href: '/services/consultancy/support-guide/ipard' },
    ],
  },
  {
    label: 'statistics',
    defaultExpanded: true,
    children: [
      { label: 'overview', href: '/services/consultancy/statistics' },
      { label: 'rdCenters', href: '/services/consultancy/statistics/rd-centers' },
      { label: 'designCenters', href: '/services/consultancy/statistics/design-centers' },
    ],
  },
];

/** The menu in one language, for the layout of the section (ConsultancyLayout). */
export const consultancySideNav = (locale: Locale): SideNavContent => ({
  items: labelled(MENU, lang[locale]),
});
