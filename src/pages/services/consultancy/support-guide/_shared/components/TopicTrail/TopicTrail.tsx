// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';
import { Link } from 'react-router-dom';

import { useLang, useLocale } from '@shared/i18n';
import { useGuide } from '../../context';
import { dateOf, pathOf, textIn, topicOf } from '../../data';
import en from './lang/en.json';
import tr from './lang/tr.json';
import './TopicTrail.scss';

/** The line above the title: the way back to the overview, and the day the page is of. */
const TopicTrail: React.FC = () => {
  const { locale } = useLocale();
  const t = useLang({ en, tr });
  const { page } = useGuide();

  return (
    <div className="topic-trail">
      {page !== 'home' && (
        <nav aria-label={t.label} className="topic-trail__steps">
          <Link to={pathOf('home')} onClick={() => window.scrollTo(0, 0)}>
            {t.guide}
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{textIn(topicOf(page).name, locale)}</span>
        </nav>
      )}
      <span className="topic-trail__date">{t.asOf.replace('{date}', dateOf(page, locale))}</span>
    </div>
  );
};

export default TopicTrail;
