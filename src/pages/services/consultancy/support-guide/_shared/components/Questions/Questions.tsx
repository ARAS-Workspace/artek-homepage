// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';
import { Accordion, AccordionItem } from '@carbon/react';

import { useGuide } from '../../context';
import { Provision } from '../Provision';
import './Questions.scss';

/**
 * The questions of the page, folded. An answer opens with the provision it
 * rests on, in the words of the law or the regulation, and says under it what
 * they mean.
 */
const Questions: React.FC = () => {
  const { questions } = useGuide();
  return (
    <Accordion className="questions">
      {questions.map(({ question, provision, answer }) => (
        <AccordionItem key={question} title={question} className="questions__item">
          <Provision of={provision} />
          <p className="questions__answer">{answer}</p>
        </AccordionItem>
      ))}
    </Accordion>
  );
};

export default Questions;
