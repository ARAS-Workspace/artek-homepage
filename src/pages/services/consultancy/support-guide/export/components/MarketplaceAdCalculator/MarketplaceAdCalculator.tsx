// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useId, useState } from 'react';
import { Checkbox } from '@carbon/react';

import { fill, useLang, useLocale } from '@shared/i18n';
import { Calculator, NumberField } from '../../../_shared/components/Calculator';
import en from './lang/en.json';
import tr from './lang/tr.json';

/**
 * The rule of Article 4 of Decision No. 5986 and Article 13 of its circular:
 * the digital marketplace promotion expense counts up to 20% of the sales that
 * come back from the advertising, and half of what counts is paid. For a target
 * country the circular raises the rate by 20 points (Article 29).
 */
const SHARE_OF_SALES = 20;
const RATE = { general: 50, target: 70 };
/** The most this support pays a company in a year: the 2026 amount of the ministry's table of limits. */
const YEARLY_LIMIT = 36993646;

const amount = (value: number | string) => Math.max(Number(value) || 0, 0);

/** The support for the advertising on a foreign marketplace. It opens on the example of the page. */
const MarketplaceAdCalculator: React.FC = () => {
  const { locale } = useLocale();
  const t = useLang({ en, tr });
  const id = useId();
  const [sales, setSales] = useState<number | string>(1000000);
  const [spend, setSpend] = useState<number | string>(250000);
  const [target, setTarget] = useState(false);

  const rate = target ? RATE.target : RATE.general;
  const counted = Math.min(amount(spend), (amount(sales) * SHARE_OF_SALES) / 100);
  const excess = amount(spend) - counted;
  const due = (counted * rate) / 100;
  const support = Math.min(due, YEARLY_LIMIT);
  const lira = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 2 });

  const note = [
    fill(t.counted, { counted: lira(counted), rate }),
    ...(excess > 0 ? [fill(t.excess, { excess: lira(excess), share: SHARE_OF_SALES })] : []),
    ...(due > YEARLY_LIMIT ? [fill(t.limit, { limit: lira(YEARLY_LIMIT) })] : []),
  ].join(' ');

  return (
    <Calculator
      title={t.title}
      result={{ label: t.result, value: fill(t.value, { value: lira(support) }), note }}
      caution={t.caution}
    >
      <NumberField label={t.sales} value={sales} step={10000} onChange={setSales} />
      <NumberField label={t.spend} value={spend} step={10000} onChange={setSpend} />
      <Checkbox
        id={`${id}-target`}
        labelText={fill(t.target, { rate: RATE.target })}
        checked={target}
        onChange={(_event, { checked }) => setTarget(checked)}
      />
    </Calculator>
  );
};

export default MarketplaceAdCalculator;
