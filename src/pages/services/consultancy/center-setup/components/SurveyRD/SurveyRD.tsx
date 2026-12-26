import { SimpleSurvey } from '../SimpleSurvey';
import { useLocale } from '@shared/i18n';

import successContentTr from '../../data/survey-rd/success-message.tr.md?raw';
import failureContentTr from '../../data/survey-rd/failure-message.tr.md?raw';
import questionsTr from '../../data/survey-rd/questions.tr.json';

import successContentEn from '../../data/survey-rd/success-message.en.md?raw';
import failureContentEn from '../../data/survey-rd/failure-message.en.md?raw';
import questionsEn from '../../data/survey-rd/questions.en.json';

const SUCCESS_CONTENT_MAP = {
  tr: successContentTr,
  en: successContentEn,
};

const FAILURE_CONTENT_MAP = {
  tr: failureContentTr,
  en: failureContentEn,
};

const QUESTIONS_MAP = {
  tr: questionsTr,
  en: questionsEn,
};

const SurveyRD = () => {
  const { locale } = useLocale();

  return (
    <SimpleSurvey
      id="arge-merkezi"
      questions={QUESTIONS_MAP[locale]}
      successContent={SUCCESS_CONTENT_MAP[locale]}
      failureContent={FAILURE_CONTENT_MAP[locale]}
    />
  );
};

export default SurveyRD;
