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
import React from 'react';

// External libraries
import {
  Header,
  HeaderContainer,
  HeaderName,
  HeaderMenu,
  HeaderMenuButton,
  HeaderMenuItem,
  SkipToContent,
  SideNav,
  SideNavItems,
  HeaderSideNavItems,
} from '@carbon/react';
import { ImproveRelevance } from '@carbon/icons-react';

// Internal modules
import type { AppTheme } from '@shared/theme';
import { useLinkNavigation, useSiteHref } from '@shared/lib/useLinkNavigation';
import {
  NavbarContent,
  HeaderContainerRenderProps,
  HeaderGlobalActions,
  HeaderNavigation,
} from '../HeaderGlobals';

// Styles
import '../AppHeader.scss';

interface AppHeaderProps {
  theme: AppTheme;
  toggleTheme: () => void;
  isThemeTransitioning: boolean;
  navContent: NavbarContent;
  /** The path the menu marks its section by (MainLayout). */
  path: string;
}

const AppHeader: React.FC<AppHeaderProps> = ({
  theme,
  toggleTheme,
  isThemeTransitioning,
  navContent,
  path,
}) => {
  const isMenuItemActive = (href: string): boolean => {
    return path === href;
  };
  const go = useLinkNavigation();
  // A link is drawn under the language of the document. The click is still given the route.
  const drawn = useSiteHref();
  // A link of the menus moves in place. A menu open over the page on a narrow
  // screen folds once a link of it is followed.
  const follow = (event: React.MouseEvent<HTMLElement>, href: string | undefined, fold: (() => void) | false) => {
    go(event, href);
    if (fold) fold();
  };

  return (
    <HeaderContainer
      render={({ isSideNavExpanded, onClickSideNavExpand }: HeaderContainerRenderProps) => (
        <>
          <Header aria-label={`${navContent.brand.shortTitle} ${navContent.brand.tagline}`}>
            <SkipToContent href={navContent.accessibility.skipToContentTarget}>
              {navContent.accessibility.skipToContent}
            </SkipToContent>

            <HeaderMenuButton
              aria-label={
                isSideNavExpanded ? navContent.mobile.menuCloseLabel : navContent.mobile.menuLabel
              }
              onClick={onClickSideNavExpand}
              isActive={isSideNavExpanded}
            />

            <HeaderName
              href={drawn(navContent.brand.homeLink)}
              prefix=""
              onClick={(event) => follow(event, navContent.brand.homeLink, isSideNavExpanded && onClickSideNavExpand)}
            >
              <ImproveRelevance
                size={20}
                style={{ marginRight: '0.5rem', verticalAlign: 'middle' }}
              />
              {navContent.brand.shortTitle} {navContent.brand.tagline}
            </HeaderName>

            <HeaderNavigation navContent={navContent} path={path} />

            <HeaderGlobalActions
              theme={theme}
              toggleTheme={toggleTheme}
              isThemeTransitioning={isThemeTransitioning}
              navContent={navContent}
            />

            <SideNav
              aria-label={navContent.accessibility.ariaLabels.mobileNavigation}
              expanded={isSideNavExpanded}
              isPersistent={false}
              onOverlayClick={onClickSideNavExpand}
            >
              <SideNavItems>
                <HeaderSideNavItems>
                  {navContent.navigation.map((item) =>
                    item.children ? (
                      <HeaderMenu
                        key={`sidenav-${item.label}`}
                        menuLinkName={item.label}
                        aria-label={item.label}
                      >
                        {item.children.map((child) => (
                          <HeaderMenuItem
                            key={`sidenav-${child.href}`}
                            href={drawn(child.href)}
                            isActive={child.href ? isMenuItemActive(child.href) : false}
                            onClick={(event) => follow(event, child.href, onClickSideNavExpand)}
                          >
                            {child.label}
                          </HeaderMenuItem>
                        ))}
                      </HeaderMenu>
                    ) : (
                      <HeaderMenuItem
                        key={`sidenav-${item.label}`}
                        href={drawn(item.href)}
                        isActive={item.href && !item.standsIn ? isMenuItemActive(item.href) : false}
                        onClick={(event) => follow(event, item.href, onClickSideNavExpand)}
                      >
                        {item.label}
                      </HeaderMenuItem>
                    )
                  )}
                </HeaderSideNavItems>
              </SideNavItems>
            </SideNav>
          </Header>
        </>
      )}
    />
  );
};

export default AppHeader;
