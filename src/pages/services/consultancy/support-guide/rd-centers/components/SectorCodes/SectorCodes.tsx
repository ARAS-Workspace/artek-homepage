// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';

import { useLang } from '@shared/i18n';
import { Cite } from '../../../_shared/components/Citations';
import en from './lang/en.json';
import tr from './lang/tr.json';
import './SectorCodes.scss';

type Code = keyof typeof tr.codes;

/**
 * The sectors of Decision No. 2017/10609 that need 30 full-time equivalents,
 * by their division: the classes the decision names, and under a class the
 * codes of six digits it lists.
 */
const DIVISIONS: { division: keyof typeof tr.divisions; classes: [Code, ...Code[]][] }[] = [
  { division: 'motorVehicles', classes: [['29.10', '29.10.01', '29.10.02', '29.10.03', '29.10.04', '29.10.07']] },
  { division: 'otherTransport', classes: [['30.30'], ['30.40'], ['30.99']] },
];

interface SectorCodesProps {
  /** The sources of the list, the way Cite takes them. */
  of: string;
}

/** The activity codes that raise the least personnel of an R&D centre from 15 to 30, and what holds for the rest. */
const SectorCodes: React.FC<SectorCodesProps> = ({ of }) => {
  const t = useLang({ en, tr });
  const row = (code: Code) => (
    <>
      <span className="sector-codes__code">{code}</span>
      <span className="sector-codes__name">{t.codes[code]}</span>
    </>
  );

  return (
    <section className="sector-codes" aria-label={t.title}>
      <h3 className="sector-codes__title">{t.title}</h3>
      <div className="sector-codes__divisions">
        {DIVISIONS.map(({ division, classes }) => (
          <div key={division}>
            <p className="sector-codes__division">{t.divisions[division]}</p>
            <ul className="sector-codes__list">
              {classes.map(([of, ...under]) => (
                <li key={of}>
                  <div className="sector-codes__row">{row(of)}</div>
                  {under.length > 0 && (
                    <ul className="sector-codes__list sector-codes__list--under">
                      {under.map((code) => (
                        <li key={code} className="sector-codes__row">
                          {row(code)}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
            {division === 'otherTransport' && (
              <div className="sector-codes__rest">
                <p className="sector-codes__value">{t.rest.value}</p>
                <p className="sector-codes__text">{t.rest.text}</p>
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="sector-codes__note">
        {t.note} <Cite of={of} />
      </p>
    </section>
  );
};

export default SectorCodes;
