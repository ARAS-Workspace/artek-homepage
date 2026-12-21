// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';
import { Accordion, AccordionItem } from '@carbon/react';

import { fill, useLang, useLocale } from '@shared/i18n';
import { useGuide } from '../../context';
import { groupedSources } from '../../data';
import en from './lang/en.json';
import tr from './lang/tr.json';
import './Citations.scss';

/** Every source of the page under its number, folded until it is asked for. */
const Sources: React.FC = () => {
  const { locale } = useLocale();
  const t = useLang({ en, tr });
  const { sources } = useGuide();

  return (
    <Accordion className="sources">
      <AccordionItem title={fill(t.list, { count: sources.length })} className="sources__item">
        {groupedSources(sources, locale).map((group) => (
          <section key={group.name} className="sources__group">
            <h3 className="sources__title">{group.name}</h3>
            <ol className="sources__list">
              {group.sources.map(({ id, number, publisher, title, url }) => (
                <li key={id} value={number}>
                  {publisher} ·{' '}
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {title}
                  </a>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </AccordionItem>
    </Accordion>
  );
};

export default Sources;
