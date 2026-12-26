// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';

import { fill, useLang } from '@shared/i18n';
import { useGuide } from '../../context';
import en from './lang.en.json';
import tr from './lang.tr.json';
import './Citations.scss';

interface CiteProps {
  /** The sources, by their ids in sources.json with a space between. */
  of: string;
}

/**
 * The numbers of the sources a sentence rests on. Each leads to the official
 * publication itself. A source the page does not list stops the build: the
 * prerender draws the page and ends on the error.
 */
const Cite: React.FC<CiteProps> = ({ of }) => {
  const t = useLang({ en, tr });
  const { page, sources } = useGuide();

  return (
    <span className="cite">
      {of.split(' ').map((id) => {
        const source = sources.find((listed) => listed.id === id);
        if (!source) throw new Error(`support-guide: ${page} cites ${id}, which sources.json does not list for it`);
        const { number, publisher, title, url } = source;
        return (
          <a
            key={id}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            title={`${publisher} · ${title}`}
            aria-label={fill(t.source, { number, publisher, title })}
          >
            [{number}]
          </a>
        );
      })}
    </span>
  );
};

export default Cite;
