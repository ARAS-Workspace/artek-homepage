// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState } from 'react';

import { fill, useLang, useLocale } from '@shared/i18n';
import { Calculator, NumberField } from '../../../_shared/components/Calculator';
import en from './lang.en.json';
import tr from './lang.tr.json';

/**
 * The rule of Article 35 of the implementing regulation: support staff up to
 * 10% of the R&D and design personnel, and up to 20% in a company of fewer
 * than 15 people in all. A fraction counts as the next whole person.
 */
const SMALL_BELOW = 15;
const RATE = { small: 20, general: 10 };

const count = (value: number | string) => Math.max(Number(value) || 0, 0);

/** How many of the support staff of a company in a zone the incentives take in. It opens on the example of the text. */
const SupportStaffCalculator: React.FC = () => {
  const { locale } = useLocale();
  const t = useLang({ en, tr });
  const [total, setTotal] = useState<number | string>(12);
  const [research, setResearch] = useState<number | string>(10);

  const small = count(total) < SMALL_BELOW;
  const rate = small ? RATE.small : RATE.general;
  const tooMany = count(research) > count(total);
  // Whole numbers are multiplied before they are divided, so 30 × 10% is 3 and not a little more.
  const limit = Math.ceil((count(research) * rate) / 100);

  return (
    <Calculator
      title={t.title}
      result={{
        label: t.result,
        value: tooMany ? '–' : fill(t.value, { value: limit.toLocaleString(locale) }),
        note: tooMany ? t.tooMany : fill(small ? t.small : t.general, { least: SMALL_BELOW, rate }),
      }}
      caution={t.caution}
    >
      <NumberField label={t.total} value={total} onChange={setTotal} />
      <NumberField
        label={t.research}
        value={research}
        onChange={setResearch}
        invalid={tooMany ? t.tooMany : undefined}
      />
    </Calculator>
  );
};

export default SupportStaffCalculator;
