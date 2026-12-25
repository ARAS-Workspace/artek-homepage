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

// ─────────────────────────────────────────────────────────────
// External Libraries
// ─────────────────────────────────────────────────────────────
import { lazy } from 'react';
import type { RouteObject } from 'react-router-dom';

// ─────────────────────────────────────────────────────────────
// Shared Components
// ─────────────────────────────────────────────────────────────
import { ErrorPage } from '@shared/errors/ErrorPage';
import { NotFoundPage } from '@shared/errors/NotFoundPage';

// ─────────────────────────────────────────────────────────────
// Layouts
// ─────────────────────────────────────────────────────────────
import { MainLayout } from '@local/layout/MainLayout';
import { ConsultancyLayout } from '@local/layout/ConsultancyLayout';
import { AILayout } from '@local/layout/AILayout';

// ─────────────────────────────────────────────────────────────
// Pages - Main Layout
// ─────────────────────────────────────────────────────────────
const HomePage = lazy(() => import('@pages/home'));
const Contact = lazy(() => import('@pages/contact'));
const Company = lazy(() => import('@pages/company'));

// ─────────────────────────────────────────────────────────────
// Pages - Legal
// ─────────────────────────────────────────────────────────────
const KVKK = lazy(() => import('@pages/kvkk'));

// ─────────────────────────────────────────────────────────────
// Pages - AI Layout
// ─────────────────────────────────────────────────────────────
const AIPage = lazy(() => import('@pages/ai'));

// ─────────────────────────────────────────────────────────────
// Pages - Consultancy Layout
// ─────────────────────────────────────────────────────────────
const ConsultancyHome = lazy(() => import('@pages/services/consultancy/home'));
const ProjectConsultancy = lazy(() => import('@pages/services/consultancy/project'));
const TechnicalEducation = lazy(
  () => import('@pages/services/consultancy/technical-education')
);
const CentersSetup = lazy(() => import('@pages/services/consultancy/center-setup'));
const SupportGuideHome = lazy(() => import('@pages/services/consultancy/support-guide/home'));
const SupportGuideRDCenters = lazy(
  () => import('@pages/services/consultancy/support-guide/rd-centers')
);
const SupportGuideDesignCenters = lazy(
  () => import('@pages/services/consultancy/support-guide/design-centers')
);
const SupportGuideZones = lazy(
  () => import('@pages/services/consultancy/support-guide/technology-development-zones')
);
const SupportGuideTekmer = lazy(() => import('@pages/services/consultancy/support-guide/tekmer'));
const SupportGuideTubitak = lazy(() => import('@pages/services/consultancy/support-guide/tubitak'));
const SupportGuideKosgeb = lazy(() => import('@pages/services/consultancy/support-guide/kosgeb'));
const SupportGuideTuseb = lazy(() => import('@pages/services/consultancy/support-guide/tuseb'));
const SupportGuideUdham = lazy(() => import('@pages/services/consultancy/support-guide/udham'));
const SupportGuideInternationalPrograms = lazy(
  () => import('@pages/services/consultancy/support-guide/international-programs')
);
const SupportGuideInvestmentIncentives = lazy(
  () => import('@pages/services/consultancy/support-guide/investment-incentives')
);
const SupportGuideDigitalTransformation = lazy(
  () => import('@pages/services/consultancy/support-guide/digital-transformation')
);
const SupportGuideExport = lazy(() => import('@pages/services/consultancy/support-guide/export'));
const SupportGuideDevelopmentAgencies = lazy(
  () => import('@pages/services/consultancy/support-guide/development-agencies')
);
const SupportGuideIpard = lazy(() => import('@pages/services/consultancy/support-guide/ipard'));
const CentersStatisticsHome = lazy(() => import('@pages/services/consultancy/statistics/home'));
const CentersStatisticsRDCenters = lazy(
  () => import('@pages/services/consultancy/statistics/rd-centers')
);
const CentersStatisticsDesignCenters = lazy(
  () => import('@pages/services/consultancy/statistics/design-centers')
);

// ─────────────────────────────────────────────────────────────
// Pages - Standalone (No Layout)
// ─────────────────────────────────────────────────────────────
const UnderConstructionPage = lazy(
  () => import('@pages/under-construction')
);

// ─────────────────────────────────────────────────────────────
// Routes — the table alone, read by tools/scripts/lib/route-sources.js.
// The browser's router is made from it in base/entry/browser.tsx, the
// server render's in base/entry/entry-server.tsx.
// ─────────────────────────────────────────────────────────────
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <MainLayout />,
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: '/company',
        element: <Company />,
      },
      {
        path: '/kvkk',
        element: <KVKK />,
      },
      {
        path: '/contact',
        element: <Contact />,
      },
      {
        // Every other address. The not-found page is a page like the rest: it
        // is drawn inside the layout, and the worker serves its prerendered
        // copy with a 404 for an address that names no page.
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
  {
    path: '/services/consultancy',
    element: <ConsultancyLayout />,
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: <ConsultancyHome />,
      },
      {
        path: 'project',
        element: <ProjectConsultancy />,
      },
      {
        path: 'technical-education',
        element: <TechnicalEducation />,
      },
      {
        path: 'center-setup',
        element: <CentersSetup />,
      },
      {
        path: 'support-guide',
        element: <SupportGuideHome />,
      },
      {
        path: 'support-guide/rd-centers',
        element: <SupportGuideRDCenters />,
      },
      {
        path: 'support-guide/design-centers',
        element: <SupportGuideDesignCenters />,
      },
      {
        path: 'support-guide/technology-development-zones',
        element: <SupportGuideZones />,
      },
      {
        path: 'support-guide/tekmer',
        element: <SupportGuideTekmer />,
      },
      {
        path: 'support-guide/tubitak',
        element: <SupportGuideTubitak />,
      },
      {
        path: 'support-guide/kosgeb',
        element: <SupportGuideKosgeb />,
      },
      {
        path: 'support-guide/tuseb',
        element: <SupportGuideTuseb />,
      },
      {
        path: 'support-guide/udham',
        element: <SupportGuideUdham />,
      },
      {
        path: 'support-guide/international-programs',
        element: <SupportGuideInternationalPrograms />,
      },
      {
        path: 'support-guide/investment-incentives',
        element: <SupportGuideInvestmentIncentives />,
      },
      {
        path: 'support-guide/digital-transformation',
        element: <SupportGuideDigitalTransformation />,
      },
      {
        path: 'support-guide/export',
        element: <SupportGuideExport />,
      },
      {
        path: 'support-guide/development-agencies',
        element: <SupportGuideDevelopmentAgencies />,
      },
      {
        path: 'support-guide/ipard',
        element: <SupportGuideIpard />,
      },
      {
        path: 'statistics',
        element: <CentersStatisticsHome />,
      },
      {
        path: 'statistics/rd-centers',
        element: <CentersStatisticsRDCenters />,
      },
      {
        path: 'statistics/design-centers',
        element: <CentersStatisticsDesignCenters />,
      },
    ],
  },
  {
    path: '/ai',
    element: <AILayout />,
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: <AIPage />,
      },
    ],
  },
  {
    path: '/under-construction',
    element: <UnderConstructionPage />,
    errorElement: <ErrorPage />,
  },
];
