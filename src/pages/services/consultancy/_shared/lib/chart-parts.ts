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

/**
 * Carbon gives the parts of a chart an English name each, and no option of the
 * chart changes it. They are named in the language of the page once Carbon has
 * drawn them. It writes its own names again with every drawing, so this is
 * called after each.
 *
 * @param holder  The element the chart is drawn in.
 * @param names  The name of a part by Carbon's own.
 *
 * @example nameParts(holder, { toolbar: 'Grafik araç çubuğu' });
 */
export function nameParts(holder: HTMLElement, names: Record<string, string>): void {
  for (const [carbons, name] of Object.entries(names)) {
    for (const part of holder.querySelectorAll(`[aria-label="${carbons}"]`)) part.setAttribute('aria-label', name);
  }
}
