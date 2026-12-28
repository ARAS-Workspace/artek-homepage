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
import { useLocation } from 'react-router-dom';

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
  SideNavMenu,
  SideNavMenuItem,
  SideNavLink,
} from '@carbon/react';
import { ImproveRelevance } from '@carbon/icons-react';

// Internal modules
import { plainPath } from '@local/nav';
import type { AppTheme } from '@shared/theme';
import { useLinkNavigation, useSiteHref } from '@shared/lib/useLinkNavigation';
import {
  NavbarContent,
  HeaderContainerRenderProps,
  HeaderGlobalActions,
  HeaderNavigation,
  SideNavContent,
} from '../HeaderGlobals';

// Styles
import '../AppHeader.scss';

interface AppHeaderSideNavProps {
  theme: AppTheme;
  toggleTheme: () => void;
  isThemeTransitioning: boolean;
  sideNavContent: SideNavContent;
  navContent: NavbarContent;
}

const AppHeaderSideNav: React.FC<AppHeaderSideNavProps> = ({
  theme,
  toggleTheme,
  isThemeTransitioning,
  sideNavContent,
  navContent,
}) => {
  const pathname = plainPath(useLocation().pathname);
  const go = useLinkNavigation();
  // A link is drawn under the language of the document. The click is still given the route.
  const drawn = useSiteHref();
  // A link of the menus moves in place. A menu open over the page on a narrow
  // screen folds once a link of it is followed.
  const follow = (event: React.MouseEvent<HTMLElement>, href: string | undefined, fold: (() => void) | false) => {
    go(event, href);
    if (fold) fold();
  };

  const isMenuItemActive = (href: string): boolean => {
    return pathname === href;
  };

  const isMenuItemActivePrefix = (href: string): boolean => {
    if (href === '/') {
      return pathname === '/';
    }
    return pathname === href || pathname.startsWith(href + '/');
  };

  const hasActiveChild = (item: any): boolean => {
    if (item.href && isMenuItemActive(item.href)) {
      return true;
    }
    if (item.children) {
      return item.children.some((child: any) => hasActiveChild(child));
    }
    return false;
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
              onClick={(event) =>
                follow(event, navContent.brand.homeLink, isSideNavExpanded && onClickSideNavExpand)
              }
            >
              <ImproveRelevance
                size={20}
                style={{ marginRight: '0.5rem', verticalAlign: 'middle' }}
              />
              {navContent.brand.shortTitle} {navContent.brand.tagline}
            </HeaderName>

            <HeaderNavigation navContent={navContent} />

            <HeaderGlobalActions
              theme={theme}
              toggleTheme={toggleTheme}
              isThemeTransitioning={isThemeTransitioning}
              navContent={navContent}
            />

            <SideNav
              aria-label={navContent.accessibility.ariaLabels.sideNavigation}
              expanded={isSideNavExpanded}
              onSideNavBlur={onClickSideNavExpand}
              href="#main-content"
            >
              <SideNavItems>
                <HeaderSideNavItems hasDivider={true}>
                  {navContent.navigation.map((item) =>
                    item.children ? (
                      <HeaderMenu
                        key={item.label}
                        aria-label={item.label}
                        menuLinkName={item.label}
                      >
                        {item.children.map((child) => (
                          <HeaderMenuItem
                            key={child.href}
                            href={drawn(child.href)}
                            isActive={child.href ? isMenuItemActivePrefix(child.href) : false}
                            onClick={(event) =>
                              follow(event, child.href, isSideNavExpanded && onClickSideNavExpand)
                            }
                          >
                            {child.label}
                          </HeaderMenuItem>
                        ))}
                      </HeaderMenu>
                    ) : (
                      <HeaderMenuItem
                        key={item.label}
                        href={drawn(item.href)}
                        isActive={item.href && !item.standsIn ? isMenuItemActivePrefix(item.href) : false}
                        onClick={(event) =>
                          follow(event, item.href, isSideNavExpanded && onClickSideNavExpand)
                        }
                      >
                        {item.label}
                      </HeaderMenuItem>
                    )
                  )}
                </HeaderSideNavItems>

                {sideNavContent.items.map((item) =>
                  item.children ? (
                    <SideNavMenu
                      // Carbon reads defaultExpanded once. The key of a group
                      // that follows the page tells its two states apart, so a
                      // link within the site opens and folds it too.
                      key={item.defaultExpanded ? item.label : `${item.label}:${hasActiveChild(item)}`}
                      title={item.label}
                      defaultExpanded={item.defaultExpanded ?? hasActiveChild(item)}
                      isActive={hasActiveChild(item)}
                      tabIndex={0}
                    >
                      {item.children.map((child) =>
                        child.children ? (
                          <SideNavMenu
                            key={child.label}
                            title={child.label}
                            defaultExpanded={child.defaultExpanded}
                            isActive={hasActiveChild(child)}
                            tabIndex={0}
                          >
                            {child.children.map((grandchild) => (
                              <SideNavMenuItem
                                key={grandchild.href}
                                href={drawn(grandchild.href)}
                                onClick={(event: React.MouseEvent<HTMLElement>) =>
                                  follow(event, grandchild.href, isSideNavExpanded && onClickSideNavExpand)
                                }
                                aria-current={
                                  grandchild.href && isMenuItemActive(grandchild.href)
                                    ? 'page'
                                    : undefined
                                }
                              >
                                {grandchild.label}
                              </SideNavMenuItem>
                            ))}
                          </SideNavMenu>
                        ) : (
                          <SideNavMenuItem
                            key={child.href}
                            href={drawn(child.href)}
                            onClick={(event: React.MouseEvent<HTMLElement>) =>
                              follow(event, child.href, isSideNavExpanded && onClickSideNavExpand)
                            }
                            aria-current={
                              child.href && isMenuItemActive(child.href) ? 'page' : undefined
                            }
                          >
                            {child.label}
                          </SideNavMenuItem>
                        )
                      )}
                    </SideNavMenu>
                  ) : (
                    <SideNavLink
                      key={item.href}
                      href={drawn(item.href)}
                      onClick={(event) =>
                        follow(event, item.href, isSideNavExpanded && onClickSideNavExpand)
                      }
                      isActive={item.href ? isMenuItemActive(item.href) : false}
                    >
                      {item.label}
                    </SideNavLink>
                  )
                )}
              </SideNavItems>
            </SideNav>
          </Header>
        </>
      )}
    />
  );
};

export default AppHeaderSideNav;
