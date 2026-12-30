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
import { Grid, Column } from '@carbon/react';

// Internal modules
import FooterLogo from './FooterLogo';
import { useLocale } from '@shared/i18n';
import type { Locale } from '@shared/i18n';
import { useLinkNavigation, useSiteHref } from '@shared/lib/useLinkNavigation';
import { MeasurementChoice } from '@shared/measurement';
import { business } from '../../seo/schemas';

// Local components/data
import footerContentTr from './lang.tr.json';
import footerContentEn from './lang.en.json';

// Styles
import './Footer.scss';

// The texts of the footer, one file for each language. The links stand here,
// each naming the key of its label there.
const lang = { en: footerContentEn, tr: footerContentTr } satisfies Record<Locale, unknown>;

const LINKS: { label: Exclude<keyof typeof footerContentTr.nav, 'linkedin'>; href: string }[] = [
  { label: 'home', href: '/' },
  { label: 'company', href: '/company' },
  { label: 'kvkk', href: '/kvkk' },
  { label: 'contact', href: '/contact' },
];

/** Where the source of the site stands, by the name of its repository. */
const REPOSITORY = 'ARAS-Workspace/artek-homepage';

const Footer: React.FC = () => {
  const { locale } = useLocale();
  const content = lang[locale];
  const go = useLinkNavigation();
  // A link is drawn under the language of the document. The click is still given the route.
  const drawn = useSiteHref();

  return (
    <footer className="footer">
      <div className="footer-separator" />

      <Grid className="footer-grid">
        <Column xlg={4} lg={4} md={8} sm={4} className="footer-logo-column">
          <FooterLogo name={content.logo} />
        </Column>

        <Column xlg={12} lg={12} md={8} sm={4} className="footer-content-column">
          <nav className="footer-nav" aria-label={content.navigation}>
            <ul className="footer-nav-list">
              {LINKS.map((link, index) => (
                <li key={index} className="footer-nav-item">
                  <a
                    href={drawn(link.href)}
                    className="footer-nav-link"
                    onClick={(event) => go(event, link.href)}
                  >
                    {content.nav[link.label]}
                  </a>
                </li>
              ))}
              <li className="footer-nav-item">
                <a href={business(locale).social.linkedin} className="footer-nav-link" target="_blank" rel="noopener noreferrer">
                  {content.nav.linkedin}
                </a>
              </li>
              <li className="footer-nav-item">
                <MeasurementChoice className="footer-nav-link" />
              </li>
            </ul>
          </nav>

          <div className="footer-nav-separator" />

          <div className="footer-copyright">
            <p className="footer-copyright-text">{content.copyright.text}</p>
            <p className="footer-copyright-additional">
              {content.copyright.source}{' '}
              <a href={`https://github.com/${REPOSITORY}`} target="_blank" rel="noopener noreferrer">
                {REPOSITORY}
              </a>
            </p>
          </div>
        </Column>
      </Grid>
    </footer>
  );
};

export default Footer;
