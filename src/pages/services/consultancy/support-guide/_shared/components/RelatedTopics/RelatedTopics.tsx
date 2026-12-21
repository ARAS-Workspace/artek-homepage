// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';

import { topicsIn } from '../../data';
import { TopicCard } from '../TopicCard';
import './RelatedTopics.scss';

interface RelatedTopicsProps {
  /** The topics, by their ids in topics.json with a space between. */
  of: string;
}

/** The topics a reader of this one is likely to need next. */
const RelatedTopics: React.FC<RelatedTopicsProps> = ({ of }) => (
  <ul className="related-topics">
    {topicsIn(of).map((topic) => (
      <li key={topic}>
        <TopicCard topic={topic} />
      </li>
    ))}
  </ul>
);

export default RelatedTopics;
