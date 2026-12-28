// SPDX-License-Identifier: AGPL-3.0-or-later
/*
 * Copyright (C) 2026 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of artek.tc.
 *
 * artek.tc is free software: you can redistribute it and/or modify it
 * under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at your
 * option) any later version. See <https://www.gnu.org/licenses/>.
 */

/**
 * Localized user-facing strings. Only text that reaches the client lives
 * here — internal log messages stay English in code.
 */

import { CONFIG } from './config';

export type Locale = 'tr' | 'en';

export interface Translations {
	errors: {
		invalidJson: string;
		validationFailed: string;
		invalidMessages: string;
		emptyMessages: string;
		messageTooLong: string;
		messageEmpty: string;
		invalidRole: string;
		firstMessageNotUser: string;
		lastMessageNotUser: string;
		payloadTooLarge: string;
		endpointNotFound: string;
		methodNotAllowed: string;
		turnstileFailed: string;
		turnstileTokenMissing: string;
		sessionInvalid: string;
		conversationFull: string;
		agentUnavailable: string;
		agentBusy: string;
		tooManyMessages: string;
		integrityViolation: string;
		conversationMissing: string;
		conversationKeyInvalid: string;
		apiError: string;
		emptyResponse: string;
		answerCutShort: string;
		answerIncomplete: string;
	};
}

const tr: Translations = {
	errors: {
		invalidJson: 'İstek gövdesi geçerli JSON değil.',
		validationFailed: 'İstek doğrulanamadı. Ayrıntılar için details alanına bakın.',
		invalidMessages: 'messages alanı geçerli bir mesaj listesi olmalıdır.',
		emptyMessages: 'En az bir mesaj gönderilmelidir.',
		messageTooLong: 'Mesaj içeriği izin verilen uzunluğu aşıyor.',
		messageEmpty: 'Mesaj içeriği boş olamaz.',
		invalidRole: 'Mesaj rolleri yalnızca user veya assistant olabilir.',
		firstMessageNotUser: 'Sohbet bir kullanıcı mesajı ile başlamalıdır.',
		lastMessageNotUser: 'Sohbetin son mesajı bir kullanıcı mesajı olmalıdır.',
		payloadTooLarge: 'İstek gövdesi çok büyük.',
		endpointNotFound: 'Uç nokta bulunamadı. Kullanılabilir: POST /api/v1/session, POST /api/v1/conversation, POST /api/v1/chat.',
		methodNotAllowed: 'Bu uç nokta yalnızca POST isteklerini kabul eder.',
		turnstileFailed: 'Güvenlik doğrulaması başarısız oldu. Lütfen sayfayı yenileyip tekrar deneyin.',
		turnstileTokenMissing: 'Güvenlik doğrulama anahtarı eksik.',
		sessionInvalid: 'Oturum doğrulanamadı. Lütfen tekrar deneyin.',
		conversationFull: 'Bu konuşma uzunluk sınırına ulaştı. Yeni bir konuşma başlatarak devam edebilirsiniz.',
		agentUnavailable: 'Şu anda yanıt verilemiyor. Daha sonra yeni bir konuşma başlatarak tekrar deneyebilirsiniz.',
		agentBusy: 'Şu anda çok sayıda istek geliyor. Lütfen biraz sonra yeniden deneyin.',
		tooManyMessages: 'Kısa sürede çok sayıda mesaj gönderildi. Lütfen biraz sonra yeniden deneyin.',
		integrityViolation: 'Sohbet geçmişi doğrulanamadı. Lütfen yeni bir sohbet başlatın.',
		conversationMissing: 'conversation alanı bir konuşma anahtarı taşımalıdır.',
		conversationKeyInvalid: 'Sohbetin anahtarı doğrulanamadı. Lütfen yeni bir sohbet başlatın.',
		apiError: 'Yanıt üretilirken bir hata oluştu. Lütfen tekrar deneyin.',
		emptyResponse: 'Üzgünüm, bir yanıt üretemedim. Lütfen sorunuzu farklı bir şekilde sormayı deneyin.',
		answerCutShort: 'Cevap uzunluk sınırında kesildi ve konuşmaya eklenmedi. Sorunuzu daraltarak yeniden sorabilirsiniz.',
		answerIncomplete: 'Bu cevap tamamlanamadı ve konuşmaya eklenmedi. Sorunuzu farklı biçimde sorabilirsiniz.',
	},
};

const en: Translations = {
	errors: {
		invalidJson: 'Request body is not valid JSON.',
		validationFailed: 'Request validation failed. See the details field.',
		invalidMessages: 'The messages field must be a valid message list.',
		emptyMessages: 'At least one message is required.',
		messageTooLong: 'Message content exceeds the allowed length.',
		messageEmpty: 'Message content cannot be empty.',
		invalidRole: 'Message roles must be either user or assistant.',
		firstMessageNotUser: 'The conversation must start with a user message.',
		lastMessageNotUser: 'The last message must be a user message.',
		payloadTooLarge: 'Request body is too large.',
		endpointNotFound: 'Endpoint not found. Available: POST /api/v1/session, POST /api/v1/conversation, POST /api/v1/chat.',
		methodNotAllowed: 'This endpoint only accepts POST requests.',
		turnstileFailed: 'Security verification failed. Please refresh the page and try again.',
		turnstileTokenMissing: 'Security verification token is missing.',
		sessionInvalid: 'Session could not be verified. Please try again.',
		conversationFull: 'This conversation has reached its length limit. Start a new conversation to carry on.',
		agentUnavailable: 'No answer can be given right now. You can start a new conversation and try again later.',
		agentBusy: 'A lot of requests are coming in right now. Please try again in a moment.',
		tooManyMessages: 'Too many messages were sent in a short time. Please try again in a moment.',
		integrityViolation: 'The conversation history could not be verified. Please start a new chat.',
		conversationMissing: 'The conversation field must carry a conversation key.',
		conversationKeyInvalid: 'The key of the conversation could not be verified. Please start a new chat.',
		apiError: 'An error occurred while generating the response. Please try again.',
		emptyResponse: "I'm sorry, I couldn't generate a response. Please try rephrasing your question.",
		answerCutShort:
			'The answer was cut off at its length limit and was not added to the conversation. You can ask again more narrowly.',
		answerIncomplete:
			'This answer could not be completed and was not added to the conversation. You can ask your question another way.',
	},
};

const TRANSLATIONS: Record<Locale, Translations> = { tr, en };

/**
 * @example const t = getTranslations(locale);
 */
export function getTranslations(locale: Locale): Translations {
	return TRANSLATIONS[locale];
}

/**
 * Parse an untrusted locale value; falls back to the default.
 * @example const locale = parseLocale(body.locale);
 */
export function parseLocale(value: unknown): Locale {
	return (CONFIG.localization.supportedLocales as readonly string[]).includes(value as string)
		? (value as Locale)
		: CONFIG.localization.defaultLocale;
}
