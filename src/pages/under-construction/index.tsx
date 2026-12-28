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

import React from 'react';
import { useNavigate } from 'react-router-dom';

import { Button } from '@carbon/react';
import { ArrowLeft, Construction } from '@carbon/icons-react';

import { SEO } from '@shared/seo';
import { useLocale } from '@shared/i18n';
import en from './lang.en.json';
import tr from './lang.tr.json';

import { DinoGame } from '@shared/games/DinoGame';
import { MeasurementChoice } from '@shared/measurement';

import meta from './meta.json';

import './styles/main.scss';

// The texts, one file for each language.
const lang = { en, tr };

/**
 * Under Construction Page
 * Layout-free, general-purpose under construction page
 */
const UnderConstructionPage: React.FC = () => {
  const navigate = useNavigate();
  const { locale } = useLocale();
  const t = lang[locale];

  const seo = meta.seo[locale];

  // noIndex page: structured data would never be consumed, so none is emitted.
  return (
    <>
      <SEO {...seo} noIndex />
      <div className="under-construction-container">
        <div className="under-construction-content">
          <div className="under-construction-icon-wrapper">
            <Construction className="under-construction-icon" />
          </div>

          <h1 className="under-construction-code">{t.errorPages.underConstruction.code}</h1>
          <h2 className="under-construction-title">{t.errorPages.underConstruction.title}</h2>
          <p className="under-construction-description">
            {t.errorPages.underConstruction.description}
          </p>

          <div className="under-construction-game-area">
            <DinoGame.Lazy theme="under-construction" />
          </div>

          <div className="under-construction-actions">
            <Button renderIcon={ArrowLeft} onClick={() => navigate('/')} size="lg">
              {t.errorPages.underConstruction.backHome}
            </Button>
            <Button kind="ghost" onClick={() => navigate(-1)} size="lg">
              {t.errorPages.underConstruction.goBack}
            </Button>
          </div>

          {/* This page has no layout, and so no foot that would hold the choice. */}
          <MeasurementChoice className="under-construction-measurement" />
        </div>
      </div>
    </>
  );
};

export default UnderConstructionPage;
