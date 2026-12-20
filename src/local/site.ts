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

import { isLocale, type Locale } from '@shared/i18n';
import { isAppTheme, type ThemePair } from '@shared/theme';
import { defaultLocale, themes, timeZone, url } from './site.json';

interface Site {
  /** The address the site is served at. */
  url: string;
  /** The locale the bare address serves. */
  defaultLocale: Locale;
  /** The two themes the switch goes between. The light one is what a first visit gets. */
  themes: ThemePair;
  /** The time zone the dates of the content are written in, by its name in the IANA database. */
  timeZone: string;
}

/**
 * A value of site.json as a name the shared modules know. The file is data,
 * so what it holds comes as plain text. The language module and the theme
 * module say which names they know (`isLocale`, `isAppTheme`): a name they
 * do not know stops the site where it starts, with the name in the message.
 */
function known<Name extends string>(knows: (name: string) => name is Name, value: string, what: string): Name {
  if (!knows(value)) {
    throw new Error(`src/local/site.json: "${value}" is not ${what} the shared modules know`);
  }
  return value;
}

/** Whether the runtime takes a name as a time zone. */
function knowsZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

/**
 * The time zone of site.json as a zone the runtime knows. A name `Intl` does
 * not take stops the site where it starts, the way a language or a theme the
 * shared modules do not know does. A value that is no text is stopped too:
 * `Intl` would take the zone of the machine for it.
 */
function zone(value: unknown): string {
  if (typeof value !== 'string' || !knowsZone(value)) {
    throw new Error(`src/local/site.json: "${value}" is not a time zone the runtime knows`);
  }
  return value;
}

/**
 * Where this site is served, the language and the themes it starts from, and
 * the time zone its dates are written in. The values stand in site.json
 * beside this file, which the build tools read too
 * (tools/scripts/lib/site.js). What only the tools read of it, the routes
 * the site map leaves out, is not taken here. The address goes into the
 * site's SEO identity (seo/config.ts), so the tags of a page name the
 * address the site map is written with. The languages the site is served in
 * are not among the values: they are the languages of the shared modules,
 * and the site names the default one. The browser entry gives the default
 * language and the themes to their providers, and whatever needs them under
 * src/shared reads them there.
 */
export const site: Site = {
  url,
  defaultLocale: known(isLocale, defaultLocale, 'a language'),
  themes: {
    light: known(isAppTheme, themes.light, 'a theme'),
    dark: known(isAppTheme, themes.dark, 'a theme'),
  },
  timeZone: zone(timeZone),
};
