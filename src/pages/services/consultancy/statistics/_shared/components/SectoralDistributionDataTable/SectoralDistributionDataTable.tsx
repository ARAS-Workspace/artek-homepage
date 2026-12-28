import React, { useMemo } from 'react';
import { DataTableWithSearch } from '../../../../_shared/components/DataTableWithSearch';
import { useLocale } from '@shared/i18n';
import { bySector, type CenterType } from '../../data';
import en from './lang.en.json';
import tr from './lang.tr.json';

// The texts, one file for each language.
const lang = { en, tr };

interface SectoralDistributionDataTableProps {
  centerType: CenterType;
}

/** The sectors that have centres, with how many each has. */
const SectoralDistributionDataTable: React.FC<SectoralDistributionDataTableProps> = ({
  centerType,
}) => {
  const { locale } = useLocale();
  const t = lang[locale];
  const centerTypeLabel = t.centerType[centerType];

  const headers = [
    { key: 'sector', header: t.sectoralDistributionDataTable.headers.sector },
    {
      key: 'count',
      header: t.sectoralDistributionDataTable.headers.centerCount.replace(
        '{centerType}',
        centerTypeLabel
      ),
      isSortable: true,
    },
  ];

  const rows = useMemo(
    () =>
      bySector(centerType, locale).map(({ name, value }, index) => ({
        id: String(index + 1),
        sector: name,
        count: value,
      })),
    [centerType, locale]
  );

  return (
    <DataTableWithSearch
      data={rows}
      headers={headers}
      searchPlaceholder={t.sectoralDistributionDataTable.searchPlaceholder}
      defaultSortKey="count"
      defaultSortDirection="DESC"
    />
  );
};

export default SectoralDistributionDataTable;
