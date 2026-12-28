import React, { useMemo } from 'react';
import { DataTableWithSearch } from '../../../../_shared/components/DataTableWithSearch';
import { useLocale } from '@shared/i18n';
import { centersOf, type CenterType } from '../../data';
import en from './lang.en.json';
import tr from './lang.tr.json';

// The texts, one file for each language.
const lang = { en, tr };

interface CentersDataTableProps {
  centerType: CenterType;
}

const CentersDataTable: React.FC<CentersDataTableProps> = ({ centerType }) => {
  const { locale } = useLocale();
  const t = lang[locale];

  const headers = [
    { key: 'name', header: t.centersDataTable.headers.companyName },
    { key: 'city', header: t.centersDataTable.headers.city },
    { key: 'sector', header: t.centersDataTable.headers.sector },
  ];

  const rows = useMemo(
    () =>
      centersOf(centerType, locale).map((center, index) => ({ id: String(index + 1), ...center })),
    [centerType, locale]
  );

  return (
    <DataTableWithSearch
      data={rows}
      headers={headers}
      searchPlaceholder={t.centersDataTable.searchPlaceholder}
    />
  );
};

export default CentersDataTable;
