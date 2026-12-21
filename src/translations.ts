// SPDX-License-Identifier: AGPL-3.0-or-later
/*
 * Copyright (C) 2025-2026 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of artek.tc.
 *
 * artek.tc is free software: you can redistribute it and/or modify it
 * under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at your
 * option) any later version. See <https://www.gnu.org/licenses/>.
 */

/**
 * Translations for ARTEK Mail Worker / Server-side validation messages and responses
 */

import { CONFIG } from './config';

export type Locale = (typeof CONFIG.localization.supportedLocales)[number];

export interface ValidationMessages {
	invalidRequest: string;
	nameMinLength: string;
	nameMaxLength: string;
	invalidEmail: string;
	phoneMaxLength: string;
	companyMaxLength: string;
	subjectMinLength: string;
	subjectMaxLength: string;
	messageMinLength: string;
	messageMaxLength: string;
	captchaMissing: string;
}

export interface ErrorMessages {
	securityVerificationFailed: string;
	emailSendFailed: string;
	internalServerError: string;
}

export interface SuccessMessages {
	messageSent: string;
}

export interface EmailMessages {
	autoReplySubject: string;
}

export interface Translations {
	validation: ValidationMessages;
	errors: ErrorMessages;
	success: SuccessMessages;
	email: EmailMessages;
}

const V = CONFIG.validation;

const translations: Record<Locale, Translations> = {
	tr: {
		validation: {
			invalidRequest: 'Geçersiz istek',
			nameMinLength: `Ad Soyad en az ${V.name.min} karakter olmalıdır`,
			nameMaxLength: `Ad Soyad en fazla ${V.name.max} karakter olabilir`,
			invalidEmail: 'Geçersiz e-posta adresi',
			phoneMaxLength: `Telefon en fazla ${V.phone.max} karakter olabilir`,
			companyMaxLength: `Şirket adı en fazla ${V.company.max} karakter olabilir`,
			subjectMinLength: `Konu en az ${V.subject.min} karakter olmalıdır`,
			subjectMaxLength: `Konu en fazla ${V.subject.max} karakter olabilir`,
			messageMinLength: `Mesaj en az ${V.message.min} karakter olmalıdır`,
			messageMaxLength: `Mesaj en fazla ${V.message.max} karakter olabilir`,
			captchaMissing: 'Güvenlik doğrulama kodu eksik',
		},
		errors: {
			securityVerificationFailed: 'Güvenlik doğrulaması başarısız oldu.',
			emailSendFailed: 'Email gönderilemedi. Lütfen daha sonra tekrar deneyin.',
			internalServerError: 'Sunucu hatası oluştu',
		},
		success: {
			messageSent: 'Mesajınız başarıyla gönderildi. En kısa sürede size dönüş yapacağız.',
		},
		email: {
			autoReplySubject: 'Mesajınız Alındı - ARTEK',
		},
	},
	en: {
		validation: {
			invalidRequest: 'Invalid request',
			nameMinLength: `Name must be at least ${V.name.min} characters`,
			nameMaxLength: `Name must be at most ${V.name.max} characters`,
			invalidEmail: 'Invalid email address',
			phoneMaxLength: `Phone must be at most ${V.phone.max} characters`,
			companyMaxLength: `Company must be at most ${V.company.max} characters`,
			subjectMinLength: `Subject must be at least ${V.subject.min} characters`,
			subjectMaxLength: `Subject must be at most ${V.subject.max} characters`,
			messageMinLength: `Message must be at least ${V.message.min} characters`,
			messageMaxLength: `Message must be at most ${V.message.max} characters`,
			captchaMissing: 'Captcha token missing',
		},
		errors: {
			securityVerificationFailed: 'Security verification failed.',
			emailSendFailed: 'Failed to send email. Please try again later.',
			internalServerError: 'Internal server error',
		},
		success: {
			messageSent: 'Your message has been sent successfully. We will get back to you soon.',
		},
		email: {
			autoReplySubject: 'Your Message Received - ARTEK',
		},
	},
};

/**
 * Get translations for a given locale
 * @example const t = getTranslations(locale);
 */
export function getTranslations(locale: Locale): Translations {
	return translations[locale];
}

/**
 * The locale a request asked for, or the default when it named none or one
 * this worker does not have.
 * @example const locale = parseLocale(body.locale);
 */
export function parseLocale(value: unknown): Locale {
	return (CONFIG.localization.supportedLocales as readonly unknown[]).includes(value)
		? (value as Locale)
		: CONFIG.localization.defaultLocale;
}
