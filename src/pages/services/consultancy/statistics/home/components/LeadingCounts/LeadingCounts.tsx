// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';

import { useLocale, type Locale } from '@shared/i18n';
import { byProvince, bySector, summaryOf, type CenterType, type Count } from '../../../_shared/data';
import en from './lang.en.json';
import tr from './lang.tr.json';
import './LeadingCounts.scss';

// The texts, one file for each language.
const lang = { en, tr };

/** How many of the largest are listed. The pages of the two kinds list them all. */
const LISTED = 5;

const COUNTS: Record<LeadingCountsProps['of'], (kind: CenterType, locale: Locale) => Count[]> = {
  sector: bySector,
  province: byProvince,
};

interface LeadingCountsProps {
  of: 'sector' | 'province';
}

/** The sectors or the provinces with the most centres, for each kind of centre. */
const LeadingCounts: React.FC<LeadingCountsProps> = ({ of }) => {
  const { locale } = useLocale();
  const t = lang[locale];

  return (
    <div className="leading-counts">
      {(['rd', 'design'] as const).map((kind) => {
        const total = summaryOf(kind).totalCenters;
        const leading = COUNTS[of](kind, locale).slice(0, LISTED);
        return (
          <div key={kind}>
            <h3 className="leading-counts__title">{t[kind]}</h3>
            <ol className="leading-counts__list">
              {leading.map(({ name, value }) => (
                <li key={name} className="leading-counts__item">
                  <span className="leading-counts__name">{name}</span>
                  <span className="leading-counts__value">
                    {value.toLocaleString(locale)}
                    <span className="leading-counts__share">
                      {(value / total).toLocaleString(locale, { style: 'percent' })}
                    </span>
                  </span>
                  <span
                    className="leading-counts__bar"
                    style={{ inlineSize: `${(value / leading[0].value) * 100}%` }}
                    aria-hidden="true"
                  />
                </li>
              ))}
            </ol>
          </div>
        );
      })}
    </div>
  );
};

export default LeadingCounts;
