// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useId, useState } from 'react';
import { Checkbox } from '@carbon/react';

import { fill, useLang, useLocale } from '@shared/i18n';
import { Calculator, NumberField } from '../../../_shared/components/Calculator';
import en from './lang/en.json';
import tr from './lang/tr.json';
import './TubitakShareCalculator.scss';

/**
 * The rule of Article 6 of the 1505 implementation principles: TÜBİTAK meets
 * 75% of the supported budget when the customer company is an SME on the day
 * it applies, and 60% when it is large. The Board caps the part TÜBİTAK meets,
 * at 2,300,000 TL in the TEYDEB limits table read on December 22, 2026. The
 * customer company meets the rest. The project incentive bonus and the
 * institution share stay outside the split: TÜBİTAK transfers them separately.
 */
const RATE = { sme: 75, large: 60 };
const CEILING = 2_300_000;

const amount = (value: number | string) => Math.max(Number(value) || 0, 0);

/** The part of a 1505 budget that TÜBİTAK meets, and the part left to the customer. It opens on the example of the text. */
const TubitakShareCalculator: React.FC = () => {
  const { locale } = useLocale();
  const t = useLang({ en, tr });
  const id = useId();
  const [budget, setBudget] = useState<number | string>(4_000_000);
  const [large, setLarge] = useState(false);

  const rate = large ? RATE.large : RATE.sme;
  // The budget is multiplied before it is divided, so 75% of 4,000,000 is 3,000,000 and not a little less.
  const byRate = (amount(budget) * rate) / 100;
  const capped = byRate > CEILING;
  const tubitak = capped ? CEILING : byRate;
  const money = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 2 });

  return (
    <Calculator
      title={t.title}
      result={{
        label: t.result,
        value: fill(t.value, { value: money(tubitak) }),
        note: fill(capped ? t.capped : t.rated, {
          rate,
          ceiling: money(CEILING),
          customer: money(amount(budget) - tubitak),
        }),
      }}
      caution={t.caution}
    >
      <NumberField label={t.budget} value={budget} step={100000} onChange={setBudget} />
      <Checkbox
        id={`${id}-large`}
        labelText={t.large}
        checked={large}
        onChange={(_event, { checked }) => setLarge(checked)}
      />
    </Calculator>
  );
};

export default TubitakShareCalculator;
