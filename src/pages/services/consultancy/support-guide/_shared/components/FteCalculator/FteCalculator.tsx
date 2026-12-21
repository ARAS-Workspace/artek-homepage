// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useId, useState } from 'react';
import { Button, Checkbox, IconButton, NumberInput } from '@carbon/react';
import { Add, TrashCan } from '@carbon/icons-react';

import { fill, useLang, useLocale } from '@shared/i18n';
import en from './lang/en.json';
import tr from './lang/tr.json';
import './FteCalculator.scss';

/** People who give the same share of their time, in percent. A field that is emptied counts as none. */
interface Row {
  key: number;
  people: number | string;
  share: number | string;
}

/**
 * The least personnel the law asks of each kind of centre, in full-time
 * equivalents, and the team its page works out in the text. The calculator
 * opens on that team.
 */
const CENTERS = {
  rd: { least: 15, leastInListed: 30, team: [[12, 100], [6, 50]] },
  design: { least: 10, leastInListed: null, team: [[8, 100], [4, 50]] },
} as const;

const MOST_ROWS = 6;

const within = (value: number | string, most: number) => Math.min(Math.max(Number(value) || 0, 0), most);

/** The full-time equivalent of a team: each person by the share of the time given. */
const equivalentOf = (rows: Row[]) =>
  rows.reduce((sum, { people, share }) => sum + within(people, Infinity) * within(share, 100), 0) / 100;

interface FteCalculatorProps {
  of: keyof typeof CENTERS;
}

/** Works out the full-time equivalent of a team and sets it beside the least the centre needs. */
const FteCalculator: React.FC<FteCalculatorProps> = ({ of }) => {
  const { least, leastInListed, team } = CENTERS[of];
  const { locale } = useLocale();
  const t = useLang({ en, tr });
  const id = useId();
  const [rows, setRows] = useState<Row[]>(team.map(([people, share], key) => ({ key, people, share })));
  const [listed, setListed] = useState(false);

  const equivalent = equivalentOf(rows);
  const needed = listed && leastInListed !== null ? leastInListed : least;
  const missing = needed - equivalent;
  const number = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 2 });

  const change = (key: number, part: Partial<Row>) =>
    setRows((given) => given.map((row) => (row.key === key ? { ...row, ...part } : row)));
  const add = () =>
    setRows((given) => [...given, { key: Math.max(...given.map((row) => row.key)) + 1, people: 1, share: 100 }]);
  const remove = (key: number) => setRows((given) => given.filter((row) => row.key !== key));
  const steppers = (step: 'increment.number' | 'decrement.number') =>
    step === 'increment.number' ? t.increase : t.decrease;

  return (
    <section className="fte-calculator" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`} className="fte-calculator__title">
        {t.title}
      </h3>
      <div className="fte-calculator__columns">
        <div className="fte-calculator__team">
          {rows.map(({ key, people, share }) => (
            <div key={key} className="fte-calculator__row">
              <NumberInput
                id={`${id}-people-${key}`}
                label={t.people}
                value={people}
                min={0}
                allowEmpty
                disableWheel
                translateWithId={steppers}
                onChange={(_event, { value }) => change(key, { people: value })}
              />
              <NumberInput
                id={`${id}-share-${key}`}
                label={t.share[of]}
                value={share}
                min={0}
                max={100}
                step={5}
                allowEmpty
                disableWheel
                translateWithId={steppers}
                invalidText={t.shareLimit}
                onChange={(_event, { value }) => change(key, { share: value })}
              />
              <IconButton
                kind="ghost"
                label={t.remove}
                align="top-end"
                disabled={rows.length === 1}
                onClick={() => remove(key)}
              >
                <TrashCan />
              </IconButton>
            </div>
          ))}
          <Button kind="tertiary" size="md" renderIcon={Add} disabled={rows.length === MOST_ROWS} onClick={add}>
            {t.add}
          </Button>
          {leastInListed !== null && (
            <Checkbox
              id={`${id}-listed`}
              className="fte-calculator__listed"
              labelText={fill(t.listed, { least: leastInListed })}
              checked={listed}
              onChange={(_event, { checked }) => setListed(checked)}
            />
          )}
        </div>
        <div className="fte-calculator__result" role="status">
          <p className="fte-calculator__label">{t.result}</p>
          <p className="fte-calculator__value">{fill(t.value, { value: number(equivalent) })}</p>
          <div className="fte-calculator__track" aria-hidden="true">
            <div
              className="fte-calculator__bar"
              style={{ inlineSize: `${Math.min(equivalent / needed, 1) * 100}%` }}
            />
          </div>
          <p className="fte-calculator__note">
            {missing > 0
              ? fill(t.short, { least: needed, missing: number(missing) })
              : fill(t.reached, { least: needed })}
          </p>
        </div>
      </div>
      <p className="fte-calculator__caution">{t.caution}</p>
    </section>
  );
};

export default FteCalculator;
