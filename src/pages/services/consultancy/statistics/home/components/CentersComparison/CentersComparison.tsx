// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';

import { useLocale } from '@shared/i18n';
import { SimpleTable } from '@shared/mdx/SimpleTable';
import { summaryOf, type Summary } from '../../../_shared/data';
import en from './lang/en.json';
import tr from './lang/tr.json';

// The texts, one file for each language.
const lang = { en, tr };

/** The figures in the order the table lists them, each read off the summary of a kind of centre. */
const FIGURES: [keyof typeof tr.figures, (summary: Summary) => number][] = [
  ['centers', (summary) => summary.totalCenters],
  ['personnel', (summary) => summary.totalPersonnel],
  ['personnelPerCenter', (summary) => Math.round(summary.totalPersonnel / summary.totalCenters)],
  ['bachelor', (summary) => summary.educationLevel.bachelor],
  ['master', (summary) => summary.educationLevel.master],
  ['doctorate', (summary) => summary.educationLevel.doctorate],
  ['completedProjects', (summary) => summary.projects.completed],
  ['ongoingProjects', (summary) => summary.projects.ongoing],
  ['registeredPatents', (summary) => summary.patents.registered],
  ['appliedPatents', (summary) => summary.patents.applied],
  ['foreignPartnership', (summary) => summary.foreignPartnership],
];

/** The headline figures of the two kinds of centre in one table. */
const CentersComparison: React.FC = () => {
  const { locale } = useLocale();
  const t = lang[locale];
  const kinds = [summaryOf('rd'), summaryOf('design')];

  return (
    <SimpleTable>
      <thead>
        <tr>
          <th>{t.figure}</th>
          <th>{t.rd}</th>
          <th>{t.design}</th>
        </tr>
      </thead>
      <tbody>
        {FIGURES.map(([name, of]) => (
          <tr key={name}>
            <td>{t.figures[name]}</td>
            {kinds.map((summary, index) => (
              <td key={index}>{of(summary).toLocaleString(locale)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </SimpleTable>
  );
};

export default CentersComparison;
