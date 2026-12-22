// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState } from 'react';

import { fill, useLang, useLocale } from '@shared/i18n';
import { Calculator, NumberField } from '../../../_shared/components/Calculator';
import en from './lang/en.json';
import tr from './lang/tr.json';

/**
 * The support of a project under the R&D regulation of the Ministry of
 * Transport and Infrastructure: the costs accepted in the evaluation times
 * the rate (Article 3/1-h). The rate is at most 75%, and up to 100% in
 * projects run with public bodies and universities (Article 12). The sum is
 * held to the ceiling the call sets for one project. The calculator opens on
 * the example of the page: 60 million TL at 75% in the call RS-2025-01, whose
 * ceiling is 40 million TL.
 */
const EXAMPLE = { cost: 60_000_000, rate: 75, ceiling: 40_000_000 };
const RATE = { general: 75, most: 100 };
const STEP = 1_000_000;

const amount = (value: number | string) => Math.max(Number(value) || 0, 0);

/** How much UDHAM grants a project, and what is left to the organization. */
const UdhamSupportCalculator: React.FC = () => {
  const { locale } = useLocale();
  const t = useLang({ en, tr });
  const [cost, setCost] = useState<number | string>(EXAMPLE.cost);
  const [rate, setRate] = useState<number | string>(EXAMPLE.rate);
  const [ceiling, setCeiling] = useState<number | string>(EXAMPLE.ceiling);

  const tl = (value: number) => fill(t.tl, { value: Math.round(value).toLocaleString(locale) });
  const percent = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 1 });

  const tooHigh = amount(rate) > RATE.most;
  // The amount is multiplied before it is divided, so 60 million at 75% is 45 million to the lira.
  const byRate = (amount(cost) * amount(rate)) / 100;
  // An emptied ceiling holds nothing back: the rate alone is applied.
  const capped = amount(ceiling) > 0 && byRate > amount(ceiling);
  const support = capped ? amount(ceiling) : byRate;
  const own = amount(cost) - support;
  const note = [
    capped ? fill(t.capped, { rate: percent(amount(rate)), value: tl(byRate) }) : '',
    amount(ceiling) > 0 ? '' : t.noCeiling,
    fill(t.own, { value: tl(own), share: percent(amount(cost) > 0 ? (own / amount(cost)) * 100 : 0) }),
    amount(rate) > RATE.general ? fill(t.above, { rate: RATE.general }) : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Calculator
      title={t.title}
      result={{ label: t.result, value: tooHigh ? '–' : tl(support), note: tooHigh ? t.tooHigh : note }}
      caution={t.caution}
    >
      <NumberField label={t.cost} value={cost} step={STEP} onChange={setCost} />
      <NumberField
        label={t.rate}
        value={rate}
        max={RATE.most}
        step={5}
        onChange={setRate}
        invalid={tooHigh ? t.tooHigh : undefined}
      />
      <NumberField label={t.ceiling} value={ceiling} step={STEP} onChange={setCeiling} />
    </Calculator>
  );
};

export default UdhamSupportCalculator;
