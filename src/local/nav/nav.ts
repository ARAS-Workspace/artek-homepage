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

import type { NavbarContent } from '@local/layout/HeaderGlobals';
import type { Locale } from '@shared/i18n';
import en from './lang.en.json';
import tr from './lang.tr.json';
import { labelled, type MenuEntry } from './menu';

// The texts of the header, one file for each language. A label is named by its
// key there: the addresses and the shape of its menu stand below. The menu at
// the side of a section stands in a folder of its own (src/local/sidenav).
const lang = { en, tr } satisfies Record<Locale, unknown>;

type HeaderKey = keyof typeof tr.header.nav;

const HEADER: MenuEntry<HeaderKey>[] = [
  { label: 'home', href: '/' },
  { label: 'consultancy', href: '/services/consultancy' },
  // Until the section has pages of its own, its visitors write to us.
  { label: 'software', href: '/contact', standsIn: true },
  { label: 'company', href: '/company' },
  { label: 'contact', href: '/contact' },
  { label: 'ai', href: '/ai' },
];

const header = (t: typeof tr): NavbarContent => ({
  brand: { ...t.header.brand, homeLink: '/' },
  navigation: labelled(HEADER, t.header.nav),
  theme: t.header.theme,
  mobile: t.header.mobile,
  accessibility: { ...t.header.accessibility, skipToContentTarget: '#main-content' },
});

export const HEADER_CONTENT_MAP: Record<Locale, NavbarContent> = {
  tr: header(lang.tr),
  en: header(lang.en),
};
