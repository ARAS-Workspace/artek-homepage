// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';
import { Calculator, Information, WarningAlt } from '@carbon/icons-react';

import './Note.scss';

const ICONS = { example: Calculator, info: Information, warning: WarningAlt };

interface NoteProps {
  /** A worked example, a pointer, or a difference between official texts the reader has to know of. */
  kind: keyof typeof ICONS;
  title: string;
  children: React.ReactNode;
}

/** A passage set apart from the text. It takes what a paragraph takes, the numbers of the sources too. */
const Note: React.FC<NoteProps> = ({ kind, title, children }) => {
  const Icon = ICONS[kind];
  return (
    <aside className={`note note--${kind}`}>
      <Icon size={20} className="note__icon" aria-hidden="true" />
      <div className="note__body">
        <p className="note__title">{title}</p>
        {children}
      </div>
    </aside>
  );
};

export default Note;
