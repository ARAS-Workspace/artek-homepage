// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';

import { useLang, useLocale } from '@shared/i18n';
import { SimpleTable } from '@shared/mdx/SimpleTable';
import { Cite } from '../../../_shared/components/Citations';
import { PROVINCES, dayIn } from '../../data';
import en from './lang.en.json';
import tr from './lang.tr.json';

/** The provinces KOSGEB has a list for: how many centres each has, the day of the list, and its source. */
const TekmerProvinces: React.FC = () => {
  const { locale } = useLocale();
  const { headers } = useLang({ en, tr });

  return (
    <SimpleTable>
      <thead>
        <tr>
          <th>{headers.province}</th>
          <th>{headers.centers}</th>
          <th>{headers.updated}</th>
          <th>{headers.source}</th>
        </tr>
      </thead>
      <tbody>
        {PROVINCES.map(({ name, centers, updated, source }) => (
          <tr key={name}>
            <td>{name}</td>
            <td>{centers.length}</td>
            <td>{dayIn(updated, locale)}</td>
            <td>
              <Cite of={source} />
            </td>
          </tr>
        ))}
      </tbody>
    </SimpleTable>
  );
};

export default TekmerProvinces;
