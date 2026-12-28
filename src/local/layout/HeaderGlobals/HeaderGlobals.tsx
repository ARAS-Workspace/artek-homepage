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
  HeaderNavigation as CarbonHeaderNavigation,
  HeaderMenu,
  HeaderMenuItem,
  HeaderGlobalBar,
  HeaderGlobalAction,
} from '@carbon/react';
import { Light, Asleep, RotateClockwise } from '@carbon/icons-react';

// Internal modules
import { plainPath } from '@local/nav';
import { FlagIcon, useLocale } from '@shared/i18n';
import { isLightTheme, type AppTheme } from '@shared/theme';
import { LanguageLink } from '@shared/ui/LanguageLink';
import { useLinkNavigation, useSiteHref } from '@shared/lib/useLinkNavigation';
import en from './lang.en.json';
import tr from './lang.tr.json';

// The texts, one file for each language.
const lang = { en, tr };

export interface NavigationItem {
  href?: string;
  label: string;
  /** The page it leads to has an entry of its own: that one is marked there, and this one is not. */
  standsIn?: boolean;
  children?: NavigationItem[];
  defaultExpanded?: boolean;
}

export interface SideNavContent {
  items: NavigationItem[];
}

export interface NavbarContent {
  brand: {
    shortTitle: string;
    tagline: string;
    homeLink: string;
  };
  navigation: NavigationItem[];
  theme: {
    toggleLabels: {
      light: string;
      dark: string;
    };
  };
  mobile: {
    menuLabel: string;
    menuCloseLabel: string;
  };
  accessibility: {
    skipToContent: string;
    skipToContentTarget: string;
    ariaLabels: {
      mainNavigation: string;
      mobileNavigation: string;
      sideNavigation: string;
      themeToggle: string;
    };
  };
}

export interface HeaderContainerRenderProps {
  isSideNavExpanded: boolean;
  onClickSideNavExpand: () => void;
}

interface HeaderGlobalActionsProps {
  theme: AppTheme;
  toggleTheme: () => void;
  isThemeTransitioning: boolean;
  navContent: NavbarContent;
}

export const HeaderGlobalActions: React.FC<HeaderGlobalActionsProps> = ({
  theme,
  toggleTheme,
  isThemeTransitioning,
  navContent,
}) => {
  const isDark = !isLightTheme(theme);
  const { locale } = useLocale();
  const other = locale === 'tr' ? 'en' : 'tr';
  const t = lang[locale];

  return (
    <HeaderGlobalBar>
      {/* The page that is open, in the other language: a link to its address there. It shows the language it leads to. */}
      <LanguageLink to={other} label={t.language.switchTo} tooltipAlignment="end" className="language-switcher">
        <span className="lang-code">{other.toUpperCase()}</span>
        <FlagIcon locale={other} size={16} />
      </LanguageLink>

      <HeaderGlobalAction
        aria-label={
          isDark ? navContent.theme.toggleLabels.dark : navContent.theme.toggleLabels.light
        }
        tooltipAlignment="end"
        onClick={toggleTheme}
        className={`theme-switcher ${isThemeTransitioning ? 'theme-transitioning' : ''}`}
      >
        {isThemeTransitioning ? (
          <RotateClockwise size={20} className="spinner-icon" />
        ) : isDark ? (
          <Light size={20} />
        ) : (
          <Asleep size={20} />
        )}
      </HeaderGlobalAction>
    </HeaderGlobalBar>
  );
};

interface HeaderNavigationProps {
  navContent: NavbarContent;
  disableActiveStates?: boolean;
  /** The path the menu marks its section by: the address of the page, unless the layout names another. */
  path?: string;
}

export const HeaderNavigation: React.FC<HeaderNavigationProps> = ({
  navContent,
  disableActiveStates = false,
  path,
}) => {
  const location = useLocation();
  const pathname = plainPath(path ?? location.pathname);
  const go = useLinkNavigation();
  // A link is drawn under the language of the document. The click is still given the route.
  const drawn = useSiteHref();

  const isMenuItemActive = (href: string): boolean => {
    // Exact match for root
    if (href === '/') {
      return pathname === '/';
    }
    // Prefix match for other routes (e.g., /services/consultancy matches /services/consultancy/project)
    return pathname === href || pathname.startsWith(href + '/');
  };

  return (
    <CarbonHeaderNavigation aria-label={navContent.accessibility.ariaLabels.mainNavigation}>
      {navContent.navigation.map((item) =>
        item.children ? (
          <HeaderMenu key={item.label} menuLinkName={item.label} aria-label={item.label}>
            {item.children.map((child) => (
              <HeaderMenuItem
                key={child.href}
                href={drawn(child.href)}
                onClick={(event) => go(event, child.href)}
                isActive={
                  disableActiveStates ? false : child.href ? isMenuItemActive(child.href) : false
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
            onClick={(event) => go(event, item.href)}
            isActive={disableActiveStates || item.standsIn ? false : item.href ? isMenuItemActive(item.href) : false}
          >
            {item.label}
          </HeaderMenuItem>
        )
      )}
    </CarbonHeaderNavigation>
  );
};
