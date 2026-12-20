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

import type { NavbarContent, NavigationItem, SideNavContent } from '@local/layout/HeaderGlobals';
import type { Locale } from '@shared/i18n';
import en from './lang/en.json';
import tr from './lang/tr.json';

// The texts of the menus, one file for each language. A label is named by its
// key there: the addresses and the shape of the menus stand below.
const lang = { en, tr } satisfies Record<Locale, unknown>;

/** An entry of a menu: the key of its label, where it leads, and what it opens. */
interface Entry<Key extends string> {
  label: Key;
  href?: string;
  defaultExpanded?: boolean;
  children?: Entry<Key>[];
}

type HeaderKey = keyof typeof tr.header.nav;
type SideKey = keyof typeof tr.sideNav;

const HEADER: Entry<HeaderKey>[] = [
  { label: 'home', href: '/' },
  {
    label: 'services',
    children: [
      { label: 'consultancy', href: '/services/consultancy' },
      { label: 'software', href: '/under-construction' },
    ],
  },
  { label: 'company', href: '/company' },
  { label: 'contact', href: '/contact' },
];

const SIDE: Entry<SideKey>[] = [
  { label: 'intro', href: '/services/consultancy' },
  { label: 'setup', href: '/services/consultancy/centers/setup' },
  { label: 'project', href: '/services/consultancy/project' },
  { label: 'education', href: '/services/consultancy/technical-education' },
  {
    label: 'statistics',
    defaultExpanded: true,
    children: [
      { label: 'rdCenters', href: '/services/consultancy/centers/statistics/rd-centers' },
      { label: 'designCenters', href: '/services/consultancy/centers/statistics/design-centers' },
    ],
  },
];

/** A menu with the label of each entry in one language. */
const resolve = <Key extends string>(entries: Entry<Key>[], labels: Record<Key, string>): NavigationItem[] =>
  entries.map(({ label, children, ...rest }) => ({
    ...rest,
    label: labels[label],
    ...(children && { children: resolve(children, labels) }),
  }));

const header = (t: typeof tr): NavbarContent => ({
  brand: { ...t.header.brand, homeLink: '/' },
  navigation: resolve(HEADER, t.header.nav),
  theme: t.header.theme,
  mobile: t.header.mobile,
  accessibility: { ...t.header.accessibility, skipToContentTarget: '#main-content' },
});

export const HEADER_CONTENT_MAP: Record<Locale, NavbarContent> = {
  tr: header(lang.tr),
  en: header(lang.en),
};

export const getSideNavContent = (locale: Locale): SideNavContent => ({
  items: resolve(SIDE, lang[locale].sideNav),
});
