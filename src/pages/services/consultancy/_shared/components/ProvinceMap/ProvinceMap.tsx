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
import React, { useEffect, useMemo, useRef, useState } from 'react';

// Types
import type { ChoroplethChartOptions } from '@carbon/charts';
import type { Topology, GeometryCollection } from 'topojson-specification';

// External libraries
import { ChartEvent, ChoroplethChart as CarbonChoroplethChart } from '@carbon/charts-react';

// Internal modules
import { useLocale } from '@shared/i18n';
import { useIsClient } from '@shared/lib/useIsClient';
import { useTheme } from '@shared/theme';
import { nameParts } from '../../lib/chart-parts';
import en from './lang.en.json';
import tr from './lang.tr.json';

// Local components
import { ChartLoader } from '@local/ui/ChartLoader';

// Styles
import '@carbon/charts-react/styles.css';
import './ProvinceMap.scss';

// The texts, one file for each language.
const lang = { en, tr };

/** The provinces, as public/data/geoData.topojson holds them: the object Carbon reads, each province with its plate code and NAME. */
type Provinces = Topology<{ countries: GeometryCollection<{ NAME: string }> }>;

/**
 * Where a province stands on the colour scale. Carbon splits the range of the
 * values into equal classes, and beside İstanbul's hundreds most provinces
 * hold a few centres: on the values themselves nearly all of them would share
 * the lowest class. Their square roots spread them over the classes. Carbon
 * takes a value of 0 for a province without data, so a province without
 * centres stands at a tenth before the root: in the lowest class, coloured.
 */
const onScale = (count: number): number => Math.sqrt(count === 0 ? 0.1 : count);

interface ProvinceMapProps {
  /** The provinces that have centres, by their names on the map, with how many each has. */
  counts: Array<{ name: string; value: number }>;
  height?: string;
}

/** The centres of each province on the map of the provinces. Drawn in the browser only. */
const ProvinceMap: React.FC<ProvinceMapProps> = ({ counts, height = '600px' }) => {
  const isClient = useIsClient();
  const { theme: currentTheme } = useTheme();
  const { locale } = useLocale();
  const t = lang[locale];

  // The map is a file of its own, fetched once the page runs: it is not in the bundle.
  const [geoData, setGeoData] = useState<Provinces | null>(null);
  const [geoError, setGeoError] = useState<Error | null>(null);
  useEffect(() => {
    fetch('/data/geoData.topojson')
      .then((response) => {
        if (!response.ok) throw new Error('Failed to load geographic data');
        return response.json();
      })
      .then((data: Provinces) => setGeoData(data))
      .catch((error) => setGeoError(error));
  }, []);

  // Every province of the map, the ones without centres at 0.
  const countOf = useMemo(() => new Map(counts.map(({ name, value }) => [name, value])), [counts]);
  const chartData = useMemo(
    () =>
      (geoData?.objects.countries.geometries ?? []).map(({ id, properties }) => {
        const { NAME: name } = properties as { NAME: string };
        const count = countOf.get(name) ?? 0;
        return { id, name, value: onScale(count), count };
      }),
    [geoData, countOf]
  );

  // Named each time Carbon has drawn the map: at first, and after a change of
  // size, language or theme.
  const drawn = useRef<CarbonChoroplethChart>(null);
  useEffect(() => {
    const holder = drawn.current?.chartRef.current;
    const events = drawn.current?.chart?.services.events;
    if (!holder || !events) return;
    const name = () => nameParts(holder, t.chart.parts);
    name();
    events.addEventListener(ChartEvent.RENDER_FINISHED, name);
    return () => events.removeEventListener(ChartEvent.RENDER_FINISHED, name);
  }, [isClient, geoData, t]);

  if (!isClient || !geoData || geoError) {
    return <ChartLoader height={height} />;
  }

  const chartOptions: ChoroplethChartOptions = {
    height: height,
    experimental: true,
    geoData: geoData,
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
    thematic: {
      projection: 'geoMercator',
    },
    legend: {
      enabled: false,
    },
    toolbar: {
      enabled: true,
      controls: [{ type: 'Export as JPG' }, { type: 'Show as data-table' }],
    },
    tooltip: {
      enabled: true,
      // The province's own count, not its place on the scale. Carbon gives the formatter the value and the
      // label, the province's name, and nothing more: the count is looked up by the name.
      valueFormatter: (_value: number, label?: string) => String(countOf.get(label ?? '') ?? 0),
    },
    tabularRepModal: {
      tableHeadingFormatter: (headings: string[]) =>
        headings
          .filter((heading) => heading !== 'Country ID')
          .map((heading) => {
            if (heading === 'Country Name') return t.language.key;
            if (heading === 'Value') return t.language.value;
            return heading;
          }),
      // A row is [id, name, value on the scale]: it shows the name and the count, the most first.
      tableCellFormatter: (cells: string[][]) =>
        cells
          .map(([, name]) => [name, String(countOf.get(name) ?? 0)])
          .sort((a, b) => Number(b[1]) - Number(a[1])),
    },
  };

  return <CarbonChoroplethChart ref={drawn} data={chartData} options={chartOptions} />;
};

export default ProvinceMap;
