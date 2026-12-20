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

import type { NavbarContent, SideNavContent } from '@local/layout/HeaderGlobals';
import type { Locale } from '@shared/translations';
import en from './lang/en.json';
import tr from './lang/tr.json';

/** The menu of the header in each language. */
export const HEADER_CONTENT_MAP: Record<Locale, NavbarContent> = {
  tr: tr.header as NavbarContent,
  en: en.header as NavbarContent,
};

/** The side menu of the consultancy pages in each language. */
const SIDENAV_MAP: Record<Locale, SideNavContent> = {
  tr: tr.sideNav,
  en: en.sideNav,
};

export const getSideNavContent = (locale: Locale): SideNavContent => {
  return SIDENAV_MAP[locale] || SIDENAV_MAP.tr;
};
