// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState } from 'react';
import { Button } from '@carbon/react';
import { Checkmark, Copy, Launch, Policy } from '@carbon/icons-react';

import { useLang, useLocale } from '@shared/i18n';
import { useGuide } from '../../context';
import { provisionOf, textIn } from '../../data';
import { Cite } from '../Citations';
import en from './lang/en.json';
import tr from './lang/tr.json';
import './Provision.scss';

/** How long the button says that the text was copied. */
const SAID_FOR = 2000;

interface ProvisionProps {
  /** The provision, by its id in provisions.json. */
  of: string;
}

/**
 * A provision of a law or a regulation in its own words, on a card. The words
 * are the ones of the source, letter for letter and in its language, so a
 * reader who copies them finds them there. The text after the card says what
 * they mean.
 */
const Provision: React.FC<ProvisionProps> = ({ of }) => {
  const { locale } = useLocale();
  const t = useLang({ en, tr });
  const { sources } = useGuide();
  const [copied, setCopied] = useState(false);
  const { source, where, quote, translation, before, after } = provisionOf(of);
  // The dots stand outside the words that are copied.
  const shown = (words: string) => `“${before ? '… ' : ''}${words}${after ? ' …' : ''}”`;

  const copy = async () => {
    await navigator.clipboard.writeText(quote);
    setCopied(true);
    setTimeout(() => setCopied(false), SAID_FOR);
  };

  return (
    <figure className="provision">
      <figcaption className="provision__where">
        <Policy size={20} className="provision__icon" aria-hidden="true" />
        <span>
          {textIn(where, locale)} <Cite of={source} />
        </span>
      </figcaption>
      <blockquote className="provision__quote" lang="tr">
        <p className="provision__words">{shown(quote)}</p>
      </blockquote>
      {locale !== 'tr' && (
        <p className="provision__translation">
          {t.translation} {shown(translation)}
        </p>
      )}
      <div className="provision__actions">
        <Button kind="ghost" size="sm" renderIcon={copied ? Checkmark : Copy} onClick={copy}>
          <span aria-live="polite">{copied ? t.copied : t.copy}</span>
        </Button>
        <Button
          kind="ghost"
          size="sm"
          renderIcon={Launch}
          href={sources.find((listed) => listed.id === source)?.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t.open}
        </Button>
      </div>
    </figure>
  );
};

export default Provision;
