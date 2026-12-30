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
import React, { useEffect, useMemo, useState } from 'react';

// External libraries
import {
  Button,
  DataTable,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  TableToolbar,
  TableToolbarContent,
  TableToolbarSearch,
} from '@carbon/react';
import { Download } from '@carbon/icons-react';

// Internal modules
import { useLocale } from '@shared/i18n';
import en from './lang.en.json';
import tr from './lang.tr.json';

// Styles
import './DataTableWithSearch.scss';

// The texts, one file for each language.
const lang = { en, tr };

interface TableHeader {
  key: string;
  header: string;
  isSortable?: boolean;
}

interface TableRow {
  id: string;
  [key: string]: any;
}

/**
 * A text as the search compares it, small and without the marks of its
 * letters: a visitor finds İSTANBUL with "istanbul", and YILDIZ with "yıldız"
 * and with "yildiz". Turkish writes i and ı as two letters, and the small
 * form of İ outside Turkish is an i with a second dot.
 */
const folded = (text: string): string =>
  text.toLocaleLowerCase('tr').replaceAll('ı', 'i').normalize('NFD').replace(/\p{M}/gu, '');

interface DataTableWithSearchProps {
  data: TableRow[];
  headers: TableHeader[];
  searchPlaceholder?: string;
  height?: string;
  minRows?: number;
  pageSizes?: number[];
  defaultPageSize?: number;
  searchFilter?: (row: TableRow, searchValue: string) => boolean;
  defaultSortKey?: string;
  defaultSortDirection?: 'ASC' | 'DESC';
  // Custom value extractor for CSV export (useful for React elements like Links)
  csvValueExtractor?: (row: TableRow, headerKey: string) => string | number;
}

/**
 * DataTableWithSearch Component
 *
 * @example
 * <DataTableWithSearch
 *   data={myData}
 *   headers={[
 *     { key: 'name', header: 'Name', isSortable: true },
 *     { key: 'value', header: 'Value', isSortable: true }
 *   ]}
 *   searchPlaceholder="Search items..."
 *   defaultSortKey="name"
 *   defaultSortDirection="ASC"
 * />
 */
const DataTableWithSearch: React.FC<DataTableWithSearchProps> = ({
  data: tableData,
  headers,
  searchPlaceholder,
  height = '600px',
  minRows = 10,
  pageSizes = [10, 20, 30, 50],
  defaultPageSize = 10,
  searchFilter,
  defaultSortKey = '',
  defaultSortDirection = 'DESC',
  csvValueExtractor,
}) => {
  const { locale } = useLocale();
  const t = lang[locale];

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [searchValue, setSearchValue] = useState('');
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: 'ASC' | 'DESC';
  }>({
    key: defaultSortKey,
    direction: defaultSortDirection,
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [sortConfig.key, sortConfig.direction]);

  // Default search filter: search all string and number fields
  const defaultSearchFilter = (row: TableRow, search: string): boolean => {
    const sought = folded(search);
    return Object.values(row).some((value) => {
      if (typeof value === 'string') {
        return folded(value).includes(sought);
      }
      if (typeof value === 'number') {
        return value.toString().includes(sought);
      }
      return false;
    });
  };

  const filteredRows = useMemo(() => {
    if (!searchValue) return tableData;

    const filterFn = searchFilter || defaultSearchFilter;
    return tableData.filter((row: TableRow) => filterFn(row, searchValue));
  }, [tableData, searchValue, searchFilter]);

  // Apply sorting BEFORE pagination
  const sortedRows = useMemo(() => {
    if (!sortConfig.key) {
      return filteredRows;
    }

    return [...filteredRows].sort((a, b) => {
      const aValue = a[sortConfig.key];
      const bValue = b[sortConfig.key];

      // Handle null/undefined values
      if (aValue == null && bValue == null) return 0;
      if (aValue == null) return 1;
      if (bValue == null) return -1;

      // Numeric comparison
      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return sortConfig.direction === 'ASC' ? aValue - bValue : bValue - aValue;
      }

      // String comparison
      const order = String(aValue).localeCompare(String(bValue), 'tr');
      return sortConfig.direction === 'ASC' ? order : -order;
    });
  }, [filteredRows, sortConfig]);

  const totalItems = sortedRows.length;

  // Calculate pagination AFTER sorting
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const paginatedRows = sortedRows.slice(startIndex, endIndex);

  // Minimum row guarantee - add empty rows if needed. What a search finds stands alone.
  const emptyRowsCount = searchValue ? 0 : Math.max(0, minRows - paginatedRows.length);
  const emptyRows = Array.from({ length: emptyRowsCount }, (_, i) => {
    const emptyRow: TableRow = { id: `empty-${i}` };
    headers.forEach((header) => {
      emptyRow[header.key] = '\u00A0'; // Non-breaking space
    });
    return emptyRow;
  });

  const displayRows = [...paginatedRows, ...emptyRows];

  const handleSearch = (event: any) => {
    setSearchValue(event.target.value);
    setCurrentPage(1);
  };

  const exportToCSV = () => {
    if (typeof window === 'undefined') return;

    const csvHeaders = headers.map((h) => h.header).join(',');

    // Use sortedRows to preserve current table sorting in CSV export
    const csvRows = sortedRows.map((row) => {
      return headers
        .map((header) => {
          // Use custom extractor if provided, otherwise use raw value
          const value = csvValueExtractor ? csvValueExtractor(row, header.key) : row[header.key];

          // Handle values that might contain commas or quotes
          if (
            typeof value === 'string' &&
            (value.includes(',') || value.includes('"') || value.includes('\n'))
          ) {
            return `"${value.replace(/"/g, '""')}"`;
          }
          return value ?? '';
        })
        .join(',');
    });

    const csvContent = [csvHeaders, ...csvRows].join('\n');

    // Create blob and download
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    link.setAttribute('href', url);
    link.setAttribute('download', `data-export-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div style={{ height, display: 'flex', flexDirection: 'column' }}>
      <DataTable rows={displayRows} headers={headers} isSortable>
        {({
          rows,
          headers,
          getTableProps,
          getHeaderProps,
          getRowProps,
          getToolbarProps,
        }: any) => (
          <TableContainer
            style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
          >
            <TableToolbar {...getToolbarProps()} aria-label={t.dataTable.toolbar}>
              <TableToolbarContent>
                <TableToolbarSearch
                  persistent
                  labelText={t.dataTable.search}
                  closeButtonLabelText={t.dataTable.clearSearch}
                  placeholder={searchPlaceholder || t.dataTable.searchPlaceholder}
                  // The rows are searched above, page by page and in Turkish: Carbon's own
                  // search would look through the open page again and in English.
                  onChange={handleSearch}
                />
                <Button
                  kind="ghost"
                  size="lg"
                  renderIcon={Download}
                  iconDescription={t.dataTable.exportCSV}
                  onClick={exportToCSV}
                  hasIconOnly
                />
              </TableToolbarContent>
            </TableToolbar>
            <div style={{ flex: 1, overflow: 'auto' }}>
              <Table {...getTableProps()}>
                <TableHead>
                  <TableRow>
                    {headers.map((header: any) => {
                      const headerProps = getHeaderProps({ header });
                      const { key, ...restHeaderProps } = headerProps;

                      // Determine sort direction for this header
                      const currentSortDirection =
                        sortConfig.key === header.key ? sortConfig.direction : 'NONE';

                      return (
                        <TableHeader
                          key={header.key}
                          {...restHeaderProps}
                          isSortable={header.isSortable || false}
                          sortDirection={currentSortDirection}
                          onClick={() => {
                            if (header.isSortable) {
                              let newDirection: 'ASC' | 'DESC';

                              if (sortConfig.key !== header.key) {
                                // Switching to a different column - start with default direction
                                newDirection = defaultSortDirection;
                              } else {
                                // Same column - toggle: ASC <-> DESC
                                newDirection = sortConfig.direction === 'ASC' ? 'DESC' : 'ASC';
                              }

                              setSortConfig({
                                key: header.key,
                                direction: newDirection,
                              });
                            }
                          }}
                        >
                          {header.header}
                        </TableHeader>
                      );
                    })}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row: any) => {
                    const rowProps = getRowProps({ row });
                    const { key, ...restRowProps } = rowProps;
                    const isEmptyRow = row.id.startsWith('empty-');

                    return (
                      <TableRow
                        key={row.id}
                        {...restRowProps}
                        style={{
                          opacity: isEmptyRow ? 0.3 : 1,
                          pointerEvents: isEmptyRow ? 'none' : 'auto',
                        }}
                      >
                        {row.cells.map((cell: any) => (
                          <TableCell key={cell.id}>{cell.value}</TableCell>
                        ))}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <Pagination
              page={currentPage}
              pageSize={pageSize}
              pageSizes={pageSizes}
              totalItems={totalItems}
              backwardText={t.pagination.backwardText}
              forwardText={t.pagination.forwardText}
              itemsPerPageText={t.pagination.itemsPerPageText}
              itemRangeText={(min, max, total) =>
                `${min}–${max} ${t.pagination.ofText} ${total} ${t.pagination.itemsText}`
              }
              pageRangeText={(current, total) =>
                `${current} ${t.pagination.ofText} ${total} ${t.pagination.pagesText}`
              }
              onChange={({ page, pageSize }: { page: number; pageSize: number }) => {
                setCurrentPage(page);
                setPageSize(pageSize);
              }}
            />
          </TableContainer>
        )}
      </DataTable>
    </div>
  );
};

export default DataTableWithSearch;
