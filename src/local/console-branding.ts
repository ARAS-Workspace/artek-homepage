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

const ASCII_ART = `
 █████╗ ██████╗ ████████╗███████╗██╗  ██╗
██╔══██╗██╔══██╗╚══██╔══╝██╔════╝██║ ██╔╝
███████║██████╔╝   ██║   █████╗  █████╔╝
██╔══██║██╔══██╗   ██║   ██╔══╝  ██╔═██╗
██║  ██║██║  ██║   ██║   ███████╗██║  ██╗
╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚══════╝╚═╝  ╚═╝
`;

const PROJECT = 'ARTEK Homepage';
const COPYRIGHT = 'Copyright (c) 2025 Rıza Emre ARAS <r.emrearas@proton.me>';
const LICENSE = 'Licensed under AGPL-3.0.';

export function printConsoleBranding(): void {
  console.log(`%c${ASCII_ART}`, 'color: #0f62fe; font-family: monospace; font-weight: bold;');
  console.log(`%c${PROJECT}`, 'color: #525252; font-family: monospace; font-size: 11px; font-weight: bold;');
  console.log(`%c${COPYRIGHT}`, 'color: #525252; font-family: monospace; font-size: 11px;');
  console.log(`%c${LICENSE}`, 'color: #525252; font-family: monospace; font-size: 10px;');
}
