// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';

import { Cite } from '../Citations';
import './KeyFacts.scss';

interface KeyFactProps {
  value: string;
  label: string;
  note: string;
  /** The sources of the value, the way Cite takes them. */
  of: string;
}

/** One value of the topic, with what it means and where it stands written. */
export const KeyFact: React.FC<KeyFactProps> = ({ value, label, note, of }) => (
  <div className="key-facts__fact">
    <dt className="key-facts__label">{label}</dt>
    <dd className="key-facts__value">{value}</dd>
    <dd className="key-facts__note">
      {note} <Cite of={of} />
    </dd>
  </div>
);

/** The four values a reader looks for first, side by side at the head of a topic. */
export const KeyFacts: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="key-facts">
    <dl className="key-facts__list">{children}</dl>
  </div>
);
