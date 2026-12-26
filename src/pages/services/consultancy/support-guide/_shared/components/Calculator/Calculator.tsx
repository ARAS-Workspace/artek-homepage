// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useId } from 'react';
import { NumberInput } from '@carbon/react';

import { useLang } from '@shared/i18n';
import en from './lang.en.json';
import tr from './lang.tr.json';
import './Calculator.scss';

interface NumberFieldProps {
  label: string;
  value: number | string;
  onChange: (value: number | string) => void;
  max?: number;
  step?: number;
  /** Set when the field holds a number the calculation cannot take, with what to say of it. */
  invalid?: string;
}

/** A field of a calculator. It may be emptied, and is read as none then. */
export const NumberField: React.FC<NumberFieldProps> = ({ label, value, onChange, max, step, invalid }) => {
  const id = useId();
  const t = useLang({ en, tr });
  return (
    <NumberInput
      id={id}
      label={label}
      value={value}
      min={0}
      max={max}
      step={step}
      allowEmpty
      disableWheel
      invalid={invalid !== undefined}
      invalidText={invalid ?? t.range}
      translateWithId={(name) => (name === 'increment.number' ? t.increase : t.decrease)}
      onChange={(_event, state) => onChange(state.value)}
    />
  );
};

interface CalculatorProps {
  title: string;
  /** What is worked out, its value, and what the value means. */
  result: { label: string; value: string; note: string };
  /** How much of what is needed the value reaches, from 0 to 1. Without it no bar is drawn. */
  reached?: number;
  /** What the calculator leaves out. */
  caution: string;
  /** The fields. */
  children: React.ReactNode;
}

/** The frame of the calculators of the guide: the fields, and beside them the result as it changes. */
export const Calculator: React.FC<CalculatorProps> = ({ title, result, reached, caution, children }) => {
  const id = useId();
  return (
    <section className="calculator" aria-labelledby={id}>
      <h3 id={id} className="calculator__title">
        {title}
      </h3>
      <div className="calculator__columns">
        <div className="calculator__fields">{children}</div>
        <div className="calculator__result" role="status">
          <p className="calculator__label">{result.label}</p>
          <p className="calculator__value">{result.value}</p>
          {reached !== undefined && (
            <div className="calculator__track" aria-hidden="true">
              <div className="calculator__bar" style={{ inlineSize: `${Math.min(Math.max(reached, 0), 1) * 100}%` }} />
            </div>
          )}
          <p className="calculator__note">{result.note}</p>
        </div>
      </div>
      <p className="calculator__caution">{caution}</p>
    </section>
  );
};
