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

import { knownSite } from '@shared/site';
import { defaultLocale, themes, timeZone, url } from './site.json';

/**
 * Where this site is served, the language an address that names none is
 * sent to, the themes it starts from, and the time zone its dates are
 * written in. The values stand in site.json beside this file, which the
 * build tools read too (tools/scripts/lib/site.js), and the shared modules
 * hold them to the names they know (src/shared/site). What only the tools
 * read of the file is not taken here: the routes the site map leaves out,
 * the addresses the site sends on, and the language a file is named without
 * (sourceLocale). The address goes into
 * the site's SEO identity (seo/config.ts), so the tags of a page name the
 * address the site map is written with. The languages the site is served in
 * are not among the values: they are the languages of the shared modules,
 * each served under its own name, and the site names the default one. The
 * browser entry gives the default language and the themes to their
 * providers, and whatever needs them under src/shared reads them there.
 */
export const site = knownSite({ url, defaultLocale, themes, timeZone });
