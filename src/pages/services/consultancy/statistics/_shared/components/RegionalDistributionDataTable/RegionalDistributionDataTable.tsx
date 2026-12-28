import React, { useMemo } from 'react';
import { DataTableWithSearch } from '../../../../_shared/components/DataTableWithSearch';
import { useLocale } from '@shared/i18n';
import { byProvince, type CenterType } from '../../data';
import en from './lang.en.json';
import tr from './lang.tr.json';

// The texts, one file for each language.
const lang = { en, tr };

interface RegionalDistributionDataTableProps {
  centerType: CenterType;
}

/** The provinces that have centres, with how many each has. */
const RegionalDistributionDataTable: React.FC<RegionalDistributionDataTableProps> = ({
  centerType,
}) => {
  const { locale } = useLocale();
  const t = lang[locale];
  const centerTypeLabel = t.centerType[centerType];

  const headers = [
    { key: 'city', header: t.regionalDistributionDataTable.headers.city },
    {
      key: 'count',
      header: t.regionalDistributionDataTable.headers.centerCount.replace(
        '{centerType}',
        centerTypeLabel
      ),
      isSortable: true,
    },
  ];

  const rows = useMemo(
    () =>
      byProvince(centerType).map(({ name, value }, index) => ({
        id: String(index + 1),
        city: name,
        count: value,
      })),
    [centerType]
  );

  return (
    <DataTableWithSearch
      data={rows}
      headers={headers}
      searchPlaceholder={t.regionalDistributionDataTable.searchPlaceholder}
      defaultSortKey="count"
      defaultSortDirection="DESC"
    />
  );
};

export default RegionalDistributionDataTable;
