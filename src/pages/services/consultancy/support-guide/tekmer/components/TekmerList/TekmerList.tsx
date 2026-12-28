// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';

import { useLang } from '@shared/i18n';
import { DataTableWithSearch } from '../../../../_shared/components/DataTableWithSearch';
import { CENTERS } from '../../data';
import en from './lang.en.json';
import tr from './lang.tr.json';

/** A web address as the list shows it: the host alone. */
const hostOf = (web: string): string => new URL(web).host.replace(/^www\./, '');

const ROWS = CENTERS.map(({ name, city, web }, index) => ({ id: String(index + 1), name, city, host: web === null ? '' : hostOf(web), address: web ?? '' }));

/** Every centre: its name, its province and its web address, with a search. */
const TekmerList: React.FC = () => {
  const { headers, searchPlaceholder } = useLang({ en, tr });

  const rows = ROWS.map((row) => ({
    ...row,
    web: row.address ? (
      <a href={row.address} target="_blank" rel="noopener noreferrer">
        {row.host}
      </a>
    ) : (
      '–'
    ),
  }));

  return (
    <DataTableWithSearch
      data={rows}
      headers={[
        { key: 'name', header: headers.name, isSortable: true },
        { key: 'city', header: headers.province, isSortable: true },
        { key: 'web', header: headers.web },
      ]}
      searchPlaceholder={searchPlaceholder}
      defaultSortKey="name"
      defaultSortDirection="ASC"
      csvValueExtractor={(row, key) => (key === 'web' ? row.address : row[key])}
    />
  );
};

export default TekmerList;
