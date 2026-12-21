// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';
import { Link } from 'react-router-dom';
import { Button, Tile } from '@carbon/react';
import { ArrowRight, Chemistry, ColorPalette } from '@carbon/icons-react';

import { useLocale } from '@shared/i18n';
import { asOf, summaryOf, type CenterType } from '../../../_shared/data';
import en from './lang/en.json';
import tr from './lang/tr.json';
import './CentersOverview.scss';

// The texts, one file for each language.
const lang = { en, tr };

const CARDS = [
  { kind: 'rd', icon: Chemistry, page: '/services/consultancy/statistics/rd-centers' },
  { kind: 'design', icon: ColorPalette, page: '/services/consultancy/statistics/design-centers' },
] as const satisfies readonly { kind: CenterType; icon: unknown; page: string }[];

/** The two kinds of centre side by side: how many there are, and the way to each one's page. */
const CentersOverview: React.FC = () => {
  const { locale } = useLocale();
  const t = lang[locale];
  const number = (value: number) => value.toLocaleString(locale);

  return (
    <div className="centers-overview">
      {CARDS.map(({ kind, icon: Icon, page }) => {
        const summary = summaryOf(kind);
        const date = new Date(asOf(kind)).toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'UTC' });
        return (
          <Tile key={kind} className="centers-overview__card">
            <h3 className="centers-overview__title">
              <Icon size={24} />
              {t[kind].title}
            </h3>
            <p className="centers-overview__count">{number(summary.totalCenters)}</p>
            <p className="centers-overview__note">{t.active.replace('{date}', date)}</p>
            <dl className="centers-overview__figures">
              <div>
                <dt>{t.personnel}</dt>
                <dd>{number(summary.totalPersonnel)}</dd>
              </div>
              <div>
                <dt>{t.ongoingProjects}</dt>
                <dd>{number(summary.projects.ongoing)}</dd>
              </div>
            </dl>
            <Button as={Link} to={page} kind="tertiary" size="lg" renderIcon={ArrowRight}>
              {t[kind].link}
            </Button>
          </Tile>
        );
      })}
    </div>
  );
};

export default CentersOverview;
