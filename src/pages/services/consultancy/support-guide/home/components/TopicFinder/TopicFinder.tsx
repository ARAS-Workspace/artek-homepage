// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState } from 'react';
import { RadioTile, TileGroup } from '@carbon/react';
import { Building, Catalog, Globe, Idea, Industry, type CarbonIconType } from '@carbon/icons-react';

import { fill, useLang, useLocale } from '@shared/i18n';
import { TopicCard } from '../../../_shared/components/TopicCard';
import { GOALS, GROUP_IDS, groupName, TOPIC_IDS, topicOf, type Goal } from '../../../_shared/data';
import en from './lang.en.json';
import tr from './lang.tr.json';
import './TopicFinder.scss';

type Choice = Goal | 'all';

const CHOICES: Record<Choice, CarbonIconType> = {
  all: Catalog,
  develop: Idea,
  establish: Building,
  invest: Industry,
  export: Globe,
};

/**
 * The topics of the guide in their groups, narrowed to the ones that serve the
 * goal a visitor picks. Every topic is there until a goal is picked, so the
 * page reads whole without a script.
 */
const TopicFinder: React.FC = () => {
  const { locale } = useLocale();
  const t = useLang({ en, tr });
  const [choice, setChoice] = useState<Choice>('all');

  const topics = TOPIC_IDS.filter((id) => choice === 'all' || topicOf(id).goals.includes(choice));
  const groups = GROUP_IDS.map((group) => ({
    group,
    topics: topics.filter((id) => topicOf(id).group === group),
  })).filter((entry) => entry.topics.length > 0);

  return (
    <div className="topic-finder">
      <TileGroup
        name="support-guide-goal"
        legend={t.legend}
        className="topic-finder__goals"
        valueSelected={choice}
        onChange={(value) => setChoice(value as Choice)}
      >
        {(['all', ...GOALS] as const).map((goal) => {
          const Icon = CHOICES[goal];
          return (
            <RadioTile key={goal} value={goal} className="topic-finder__goal">
              <Icon size={20} className="topic-finder__icon" aria-hidden="true" />
              <span className="topic-finder__name">{t.goals[goal].name}</span>
              <span className="topic-finder__hint">{t.goals[goal].hint}</span>
            </RadioTile>
          );
        })}
      </TileGroup>
      <p className="topic-finder__count" role="status">
        {choice === 'all'
          ? fill(t.all, { count: topics.length })
          : fill(t.some, { goal: t.goals[choice].name, count: topics.length })}
      </p>
      {groups.map((entry) => (
        <section key={entry.group}>
          <h3 className="topic-finder__group">{groupName(entry.group, locale)}</h3>
          <ul className="topic-finder__topics">
            {entry.topics.map((topic) => (
              <li key={topic}>
                <TopicCard topic={topic} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

export default TopicFinder;
