// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';
import { Link } from 'react-router-dom';
import { Tile } from '@carbon/react';
import {
  ArrowRight,
  Chemistry,
  ColorPalette,
  Delivery,
  EarthEuropeAfrica,
  Enterprise,
  Growth,
  HealthCross,
  MachineLearningModel,
  Map,
  Microscope,
  Rocket,
  Store,
  Train,
  Wheat,
  type CarbonIconType,
} from '@carbon/icons-react';

import { useLang, useLocale } from '@shared/i18n';
import { pathOf, textIn, topicOf, type TopicId } from '../../data';
import en from './lang/en.json';
import tr from './lang/tr.json';
import './TopicCard.scss';

const ICONS: Record<TopicId, CarbonIconType> = {
  'rd-centers': Chemistry,
  'design-centers': ColorPalette,
  'technology-development-zones': Enterprise,
  tekmer: Rocket,
  tubitak: Microscope,
  tuseb: HealthCross,
  udham: Train,
  'international-programs': EarthEuropeAfrica,
  kosgeb: Store,
  'investment-incentives': Growth,
  'digital-transformation': MachineLearningModel,
  export: Delivery,
  'development-agencies': Map,
  ipard: Wheat,
};

/** A topic of the guide and what it covers. The whole card leads to the topic's page, once it has one. */
const TopicCard: React.FC<{ topic: TopicId }> = ({ topic }) => {
  const { locale } = useLocale();
  const t = useLang({ en, tr });
  const { asOf, name, covers } = topicOf(topic);
  const Icon = ICONS[topic];

  return (
    <Tile className={`topic-card${asOf ? ' topic-card--open' : ''}`}>
      <Icon size={24} className="topic-card__icon" aria-hidden="true" />
      <p className="topic-card__name">
        {asOf ? (
          <Link to={pathOf(topic)} onClick={() => window.scrollTo(0, 0)}>
            {textIn(name, locale)}
          </Link>
        ) : (
          textIn(name, locale)
        )}
      </p>
      <p className="topic-card__covers">{textIn(covers, locale)}</p>
      {asOf ? (
        <ArrowRight size={20} className="topic-card__arrow" aria-hidden="true" />
      ) : (
        <p className="topic-card__soon">{t.soon}</p>
      )}
    </Tile>
  );
};

export default TopicCard;
