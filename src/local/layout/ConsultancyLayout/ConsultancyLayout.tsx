// noinspection DuplicatedCode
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

// React
import React, { useMemo } from 'react';

// External libraries
import { Content } from '@carbon/react';
import { Outlet, ScrollRestoration } from 'react-router-dom';

// Internal modules
import { Footer } from '../Footer';
import { HeaderSideNav as AppHeaderSideNav } from '../HeaderSideNav';
import { NavbarContent } from '../HeaderGlobals';
import { useLocale } from '@shared/i18n';
import { useTheme } from '@shared/theme';

// Local data
import { HEADER_CONTENT_MAP } from '@local/nav';
import { consultancySideNav } from '@local/sidenav/consultancy';

interface ConsultancyLayoutProps {
  navContent?: NavbarContent;
}

/**
 * ConsultancyLayout Component
 *
 * TR: Danışmanlık sayfaları için side navigation içeren layout bileşeni.
 * Header, side nav, content area ve footer içerir.
 *
 * EN: Layout component with side navigation for consultancy pages.
 * Contains header, side nav, content area and footer.
 */
const ConsultancyLayout: React.FC<ConsultancyLayoutProps> = ({ navContent: navContentProp }) => {
  const { locale } = useLocale();
  const { theme, toggleTheme, isThemeTransitioning } = useTheme();

  const navContent = useMemo(() => {
    return navContentProp || HEADER_CONTENT_MAP[locale];
  }, [navContentProp, locale]);

  const sideNavContent = useMemo(() => {
    return consultancySideNav(locale);
  }, [locale]);

  return (
    <>
      {/* A move starts at the top of the new page; going back or forward finds
          the place the visitor left. */}
      <ScrollRestoration />
      <AppHeaderSideNav
        theme={theme}
        toggleTheme={toggleTheme}
        isThemeTransitioning={isThemeTransitioning}
        sideNavContent={sideNavContent}
        navContent={navContent}
      />
      <Content id="main-content" className="main-content-with-sidenav">
        <Outlet />
      </Content>
      <Footer />
    </>
  );
};

export default ConsultancyLayout;
