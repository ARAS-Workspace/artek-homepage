/**
 * Contact Form Component with Cloudflare Turnstile
 */

import React, { useState, useRef, useEffect } from 'react';
import { flushSync } from 'react-dom';
import { Form, TextInput, TextArea, Button, InlineNotification } from '@carbon/react';
import type { ContactFormData, ContactFormResponse, FormErrors } from './types';
import type { Locale } from '@shared/i18n';
import { loadTurnstile } from '@shared/lib/turnstile';
import { useLinkNavigation, useSiteHref } from '@shared/lib/useLinkNavigation';

// Mail Worker Configuration
const MAIL_WORKER_MODE = import.meta.env.VITE_MAIL_WORKER_MODE || 'prod';
const MAIL_WORKER_ENDPOINT =
  MAIL_WORKER_MODE === 'dev'
    ? import.meta.env.VITE_MAIL_WORKER_DEV_ENDPOINT
    : import.meta.env.VITE_MAIL_WORKER_ENDPOINT;

// Turnstile Configuration
const TURNSTILE_SITE_KEY =
  MAIL_WORKER_MODE === 'dev'
    ? import.meta.env.VITE_TURNSTILE_DEV_SITE_KEY
    : import.meta.env.VITE_TURNSTILE_SITE_KEY;

/**
 * The most characters a field may hold: the limits of the mail worker itself
 * (src/config.ts on the branch workers/mail-worker). The inputs take no more. A
 * subject and a message are often pasted: they are taken whole, and one that is
 * longer is said to be so before it is sent.
 */
const MAX_LENGTH = {
  name: 100,
  email: 254,
  phone: 40,
  company: 200,
  subject: 200,
  message: 5000,
} as const;

interface ContactFormProps {
  locale: Locale;
  translations: {
    form: {
      title: string;
      name: { label: string; placeholder: string };
      email: { label: string; placeholder: string };
      phone: { label: string; placeholder: string };
      company: { label: string; placeholder: string };
      subject: { label: string; placeholder: string };
      message: { label: string; placeholder: string };
      privacy: { before: string; link: string; after: string };
      submit: string;
      submitting: string;
      success: string;
      error: string;
      successTitle: string;
      errorTitle: string;
      checkNotLoaded: string;
      checkFailed: string;
      checkAgain: string;
      validation: {
        nameMinLength: string;
        invalidEmail: string;
        phoneRequired: string;
        companyRequired: string;
        subjectMinLength: string;
        subjectMaxLength: string;
        messageMinLength: string;
        messageMaxLength: string;
        securityCheck: string;
      };
    };
  };
}

export const ContactForm: React.FC<ContactFormProps> = ({ locale, translations: t }) => {
  const go = useLinkNavigation();
  // A link is drawn under the language of the document. The click is still given the route.
  const drawn = useSiteHref();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    subject: '',
    message: '',
  });

  const [turnstileToken, setTurnstileToken] = useState<string>('');
  // Why there is no security check to pass, by the name of its sentence.
  const [checkFailure, setCheckFailure] = useState<'checkNotLoaded' | 'checkFailed' | null>(null);
  // Counted up by the button: each count draws the widget anew.
  const [attempt, setAttempt] = useState(0);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{
    type: 'success' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });

  const turnstileRef = useRef<HTMLDivElement>(null);
  const turnstileContainerRef = useRef<HTMLDivElement>(null);
  const turnstileWidgetId = useRef<string | null>(null);
  const [isDarkMode, setIsDarkMode] = useState(false);

  // Turnstile widget responsive scaling
  useEffect(() => {
    const TURNSTILE_WIDTH = 300; // Turnstile widget default width

    const updateScale = () => {
      if (turnstileContainerRef.current) {
        const containerWidth = turnstileContainerRef.current.offsetWidth;
        const scale = containerWidth < TURNSTILE_WIDTH ? containerWidth / TURNSTILE_WIDTH : 1;
        turnstileContainerRef.current.style.setProperty('--turnstile-scale', scale.toString());
      }
    };

    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  // Listen for Carbon Design System theme changes
  // noinspection DuplicatedCode
  useEffect(() => {
    const checkTheme = () => {
      const theme = document.documentElement.getAttribute('data-carbon-theme');
      setIsDarkMode(theme === 'g100' || theme === 'g90');
    };

    checkTheme();

    const observer = new MutationObserver(checkTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-carbon-theme'],
    });

    return () => observer.disconnect();
  }, []);

  // The widget is drawn when Turnstile's script is there, and anew when the
  // theme changes or the visitor asks for another try. What goes wrong is said
  // where the widget stands, with the button for that try: without a token the
  // form cannot be sent.
  useEffect(() => {
    const draw = () => {
      if (!window.turnstile || !turnstileRef.current) return;
      try {
        turnstileWidgetId.current = window.turnstile.render(turnstileRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: isDarkMode ? 'dark' : 'light',
          callback: (token: string) => {
            setTurnstileToken(token);
            setCheckFailure(null);
            setErrors((prev) => ({ ...prev, turnstile: undefined }));
          },
          'error-callback': () => {
            setTurnstileToken('');
            setCheckFailure('checkFailed');
          },
        });
        setCheckFailure(null);
      } catch {
        setCheckFailure('checkFailed');
      }
    };

    const stopWaiting = loadTurnstile(draw, () => setCheckFailure('checkNotLoaded'));

    return () => {
      stopWaiting();
      if (window.turnstile && turnstileWidgetId.current) {
        try {
          window.turnstile.remove(turnstileWidgetId.current);
        } catch {
          // Widget already gone.
        }
      }
      turnstileWidgetId.current = null;
      setTurnstileToken('');
    };
  }, [isDarkMode, attempt]);

  const tryCheckAgain = () => {
    // The button goes with what it stands beside, and would take the keyboard along.
    turnstileContainerRef.current?.focus({ preventScroll: true });
    setCheckFailure(null);
    setAttempt((count) => count + 1);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { id, value } = e.target;
    setFormData((prev) => ({ ...prev, [id]: value }));
    // Clear error for this field
    setErrors((prev) => ({ ...prev, [id]: undefined }));
  };

  /** Marks what is wrong, and returns the first field of it in the order of the form. */
  const validateForm = (): string | undefined => {
    const newErrors: FormErrors = {};

    if (!formData.name || formData.name.trim().length < 2) {
      newErrors.name = t.form.validation.nameMinLength;
    }

    if (!formData.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = t.form.validation.invalidEmail;
    }

    if (!formData.phone || formData.phone.trim().length === 0) {
      newErrors.phone = t.form.validation.phoneRequired;
    }

    if (!formData.company || formData.company.trim().length === 0) {
      newErrors.company = t.form.validation.companyRequired;
    }

    if (!formData.subject || formData.subject.trim().length < 3) {
      newErrors.subject = t.form.validation.subjectMinLength;
    } else if (formData.subject.trim().length > MAX_LENGTH.subject) {
      newErrors.subject = t.form.validation.subjectMaxLength;
    }

    if (!formData.message || formData.message.trim().length < 10) {
      newErrors.message = t.form.validation.messageMinLength;
    } else if (formData.message.trim().length > MAX_LENGTH.message) {
      newErrors.message = t.form.validation.messageMaxLength;
    }

    if (!turnstileToken) {
      newErrors.turnstile = t.form.validation.securityCheck;
    }

    // Drawn at once: a field that gets the focus is read out with the sentence beside it.
    flushSync(() => setErrors(newErrors));
    return Object.keys(newErrors)[0];
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // What was said of an earlier form is not about this one.
    setSubmitStatus({ type: null, message: '' });
    const wrong = validateForm();
    if (wrong) {
      document.getElementById(wrong)?.focus();
      return;
    }

    setIsSubmitting(true);

    try {
      const payload: ContactFormData = {
        ...formData,
        turnstileToken,
        locale,
      };

      const response = await fetch(MAIL_WORKER_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const result: ContactFormResponse = await response.json();

      if (response.ok && result.success) {
        setSubmitStatus({
          type: 'success',
          message: result.message || t.form.success,
        });
        // Reset form
        setFormData({
          name: '',
          email: '',
          phone: '',
          company: '',
          subject: '',
          message: '',
        });
        // Reset Turnstile
        if (window.turnstile && turnstileWidgetId.current) {
          window.turnstile.reset(turnstileWidgetId.current);
        }
        setTurnstileToken('');
      } else {
        setSubmitStatus({
          type: 'error',
          message: result.error || t.form.error,
        });
        // Reset Turnstile on error
        if (window.turnstile && turnstileWidgetId.current) {
          window.turnstile.reset(turnstileWidgetId.current);
        }
        setTurnstileToken('');
      }
    } catch (error) {
      console.error('Form submission error:', error);
      setSubmitStatus({
        type: 'error',
        message: t.form.error,
      });
      // Reset Turnstile on error
      if (window.turnstile && turnstileWidgetId.current) {
        window.turnstile.reset(turnstileWidgetId.current);
      }
      setTurnstileToken('');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="contact-form">
      <h2>{t.form.title}</h2>

      {submitStatus.type && (
        <InlineNotification
          kind={submitStatus.type === 'success' ? 'success' : 'error'}
          title={submitStatus.type === 'success' ? t.form.successTitle : t.form.errorTitle}
          subtitle={submitStatus.message}
          onClose={() => setSubmitStatus({ type: null, message: '' })}
          style={{ marginBottom: '2rem' }}
        />
      )}

      <Form onSubmit={handleSubmit}>
        <TextInput
          id="name"
          labelText={t.form.name.label}
          placeholder={t.form.name.placeholder}
          maxLength={MAX_LENGTH.name}
          autoComplete="name"
          value={formData.name}
          onChange={handleChange}
          invalid={!!errors.name}
          invalidText={errors.name}
          required
        />

        <TextInput
          id="email"
          labelText={t.form.email.label}
          placeholder={t.form.email.placeholder}
          type="email"
          maxLength={MAX_LENGTH.email}
          autoComplete="email"
          value={formData.email}
          onChange={handleChange}
          invalid={!!errors.email}
          invalidText={errors.email}
          required
        />

        <TextInput
          id="phone"
          labelText={t.form.phone.label}
          placeholder={t.form.phone.placeholder}
          type="tel"
          maxLength={MAX_LENGTH.phone}
          autoComplete="tel"
          value={formData.phone}
          onChange={handleChange}
          invalid={!!errors.phone}
          invalidText={errors.phone}
          required
        />

        <TextInput
          id="company"
          labelText={t.form.company.label}
          placeholder={t.form.company.placeholder}
          maxLength={MAX_LENGTH.company}
          autoComplete="organization"
          value={formData.company}
          onChange={handleChange}
          invalid={!!errors.company}
          invalidText={errors.company}
          required
        />

        <TextInput
          id="subject"
          labelText={t.form.subject.label}
          placeholder={t.form.subject.placeholder}
          value={formData.subject}
          onChange={handleChange}
          invalid={!!errors.subject}
          invalidText={errors.subject}
          required
        />

        <TextArea
          id="message"
          labelText={t.form.message.label}
          placeholder={t.form.message.placeholder}
          rows={6}
          value={formData.message}
          onChange={handleChange}
          invalid={!!errors.message}
          invalidText={errors.message}
          required
        />

        {/* Turnstile Widget */}
        <div
          ref={turnstileContainerRef}
          className="form-check"
          tabIndex={-1}
          style={{
            marginTop: '1rem',
            marginBottom: '1rem',
            maxWidth: '100%',
            overflow: 'hidden',
          }}
        >
          <div
            ref={turnstileRef}
            style={{
              maxWidth: '100%',
              transform: 'scale(var(--turnstile-scale, 1))',
              transformOrigin: 'left top',
            }}
          />
          {checkFailure && (
            <>
              <InlineNotification
                kind="error"
                lowContrast
                hideCloseButton
                role="alert"
                title={t.form.errorTitle}
                subtitle={t.form[checkFailure]}
              />
              <Button kind="tertiary" size="md" onClick={tryCheckAgain}>
                {t.form.checkAgain}
              </Button>
            </>
          )}
          {errors.turnstile && (
            <div style={{ color: '#da1e28', fontSize: '0.75rem', marginTop: '0.5rem' }}>
              {errors.turnstile}
            </div>
          )}
        </div>

        <p className="form-privacy">
          {t.form.privacy.before}
          <a href={drawn('/kvkk')} onClick={(event) => go(event, '/kvkk')}>
            {t.form.privacy.link}
          </a>
          {t.form.privacy.after}
        </p>

        <Button
          kind="primary"
          type="submit"
          disabled={isSubmitting || !turnstileToken}
          style={{ marginTop: '1rem' }}
        >
          {isSubmitting ? t.form.submitting : t.form.submit}
        </Button>
      </Form>
    </div>
  );
};
