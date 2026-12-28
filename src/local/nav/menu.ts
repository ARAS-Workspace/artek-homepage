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

import type { NavigationItem } from '@local/layout/HeaderGlobals';

/** An entry of a menu: the key of its label, where it leads, and what it opens. */
export interface MenuEntry<Key extends string> {
  label: Key;
  href?: string;
  /** The page it leads to has an entry of its own: that one is marked there, and this one is not. */
  standsIn?: boolean;
  defaultExpanded?: boolean;
  children?: MenuEntry<Key>[];
}

/** A menu with the label of each entry in one language. */
export const labelled = <Key extends string>(
  entries: MenuEntry<Key>[],
  labels: Record<Key, string>
): NavigationItem[] =>
  entries.map(({ label, children, ...rest }) => ({
    ...rest,
    label: labels[label],
    ...(children && { children: labelled(children, labels) }),
  }));
