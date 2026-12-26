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
import { Outlet } from 'react-router-dom';

// Internal modules
import { Footer } from '../Footer';
import { Header as AppHeader } from '../Header';
import { NavbarContent } from '../HeaderGlobals';
import { useLocale } from '@shared/i18n';
import { useDocumentRoute } from '@shared/lib/useDocumentRoute';
import { useTheme } from '@shared/theme';

// Local data
import { HEADER_CONTENT_MAP } from '@local/nav';

interface MainLayoutProps {
  navContent?: NavbarContent;
}

/**
 * MainLayout Component
 *
 * TR: Ana sayfa layout bileşeni. Header, content area ve footer içerir.
 * React Router Outlet ile sayfa içeriğini render eder.
 *
 * EN: Main page layout component. Contains header, content area and footer.
 * Renders page content via React Router Outlet.
 */
const MainLayout: React.FC<MainLayoutProps> = ({ navContent: navContentProp }) => {
  const { locale } = useLocale();
  const { theme, toggleTheme, isThemeTransitioning } = useTheme();

  // The not-found document is one file, served for every missing address,
  // and the menu in it marks the section of none. On the first render of that
  // document the menu is drawn from the route it was rendered from, so what
  // React adopts is what it would have written. Once the document is taken
  // over, the menu follows the router (useDocumentRoute).
  const path = useDocumentRoute();

  const navContent = useMemo(() => {
    return navContentProp || HEADER_CONTENT_MAP[locale];
  }, [navContentProp, locale]);

  return (
    <>
      <AppHeader
        theme={theme}
        toggleTheme={toggleTheme}
        isThemeTransitioning={isThemeTransitioning}
        navContent={navContent}
        path={path}
      />
      <Content id="main-content">
        <Outlet />
      </Content>
      <Footer />
    </>
  );
};

export default MainLayout;
