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
import React, { useEffect, useMemo, useRef } from 'react';

// Types
import type { TreemapChartOptions } from '@carbon/charts';

// External libraries
import { ChartEvent, TreemapChart as CarbonTreemapChart } from '@carbon/charts-react';

// Internal modules
import { useLocale } from '@shared/i18n';
import { useIsClient } from '@shared/lib/useIsClient';
import { useTheme } from '@shared/theme';
import { nameParts } from '../../../../_shared/lib/chart-parts';
import { sectorTree, type CenterType } from '../../data';
import en from './lang.en.json';
import tr from './lang.tr.json';

// Local components
import { ChartLoader } from '@local/ui/ChartLoader';
import { fitLabels } from './fit-labels';

// Styles
import '@carbon/charts-react/styles.css';
import './TreemapChart.scss';

// The texts, one file for each language.
const lang = { en, tr };

interface TreemapChartProps {
  centerType: CenterType;
  height?: string;
}

/** The sectors of the centres, in their groups. Drawn in the browser only. */
const TreemapChart: React.FC<TreemapChartProps> = ({ centerType, height = '600px' }) => {
  const isClient = useIsClient();
  const { theme: currentTheme } = useTheme();
  const { locale } = useLocale();
  const t = lang[locale];
  const chartData = useMemo(() => sectorTree(centerType, locale), [centerType, locale]);
  const drawn = useRef<CarbonTreemapChart>(null);

  // The names are fitted, and the parts are named, each time Carbon has drawn
  // the chart: at first, and after a change of size, language or theme.
  useEffect(() => {
    const holder = drawn.current?.chartRef.current;
    const events = drawn.current?.chart?.services.events;
    if (!holder || !events) return;
    const fit = () => {
      fitLabels(holder);
      nameParts(holder, t.chart.parts);
    };
    fit();
    events.addEventListener(ChartEvent.RENDER_FINISHED, fit);
    return () => events.removeEventListener(ChartEvent.RENDER_FINISHED, fit);
  }, [isClient, t]);

  if (!isClient) {
    return <ChartLoader height={height} />;
  }

  const chartOptions: TreemapChartOptions = {
    height: height,
    experimental: true,
    theme: currentTheme,
    locale: {
      code: t.chart.locale.code,
      translations: {
        tabularRep: {
          title: t.chart.locale.tabularRep.title,
          downloadAsCSV: t.chart.locale.tabularRep.downloadAsCSV,
        },
        toolbar: {
          exportAsJPG: t.chart.locale.toolbar.exportAsJPG,
          showAsTable: t.chart.locale.toolbar.showAsTable,
          moreOptions: t.chart.locale.toolbar.moreOptions,
        },
      },
    },
    legend: {
      enabled: true,
      truncation: {
        type: 'end_line',
        numCharacter: 20,
      },
    },
    toolbar: {
      enabled: true,
      controls: [{ type: 'Export as JPG' }, { type: 'Show as data-table' }],
    },
    tooltip: {
      truncation: {
        type: 'end_line',
        numCharacter: 40,
      },
    },
    tabularRepModal: {
      tableHeadingFormatter: (headings) => {
        return headings
          .filter((heading) => heading !== 'Group')
          .map((heading) => {
            if (heading === 'Child') return t.language.key;
            if (heading === 'Value') return t.language.value;
            return heading;
          });
      },
      tableCellFormatter: (cells) => {
        const cellsWithoutGroup = cells.map((row) => [row[0], row[2]]);
        return cellsWithoutGroup.sort((a, b) => {
          const valueA = Number(a[1]);
          const valueB = Number(b[1]);
          return valueB - valueA;
        });
      },
    },
    color: {
      scale: Object.fromEntries(chartData.map((group) => [group.name, group.color])),
    },
  };

  return <CarbonTreemapChart ref={drawn} data={chartData} options={chartOptions} />;
};

export default TreemapChart;
