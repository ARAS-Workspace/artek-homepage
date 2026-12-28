// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';

import { fill, useLang, useLocale } from '@shared/i18n';
import { CENTERS, PROVINCES, READ, dayIn } from '../../data';
import en from './lang.en.json';
import tr from './lang.tr.json';

/** The sentence that says how many centres KOSGEB lists, in how many provinces, and when that was read. */
const TekmerCount: React.FC = () => {
  const { locale } = useLocale();
  const t = useLang({ en, tr });

  return <>{fill(t.count, { day: dayIn(READ, locale), provinces: PROVINCES.length, centers: CENTERS.length })}</>;
};

export default TekmerCount;
