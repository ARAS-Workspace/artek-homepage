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
 * What the worker's suites share.
 *
 * Every suite under test/ meets the worker the same way: its own module is
 * imported and its two handlers are called inside the Workers runtime, one
 * with a request and one with a batch of its queue, while everything the
 * worker reaches for is answered here instead of on the network. This file is
 * that common ground: the form, the fake Turnstile, Resend and queue, the
 * worker's log and its time limits, and the assertions. A suite holds what it
 * asserts and nothing else.
 *
 * It is not a suite itself. vitest.config.mts lists the suites by name, and
 * this file is not among them.
 */

import { createExecutionContext, createMessageBatch, getQueueResult } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { vi } from 'vitest';

import { CONFIG } from '../src/config';
import worker from '../src/index';
import type { AutoReply, Env } from '../src/types';

// The worker's address in a request. Nothing listens on it: the handler is
// called in place, with a request typed as the runtime hands one over.
const ADDRESS = 'https://mail-worker.test/send';
const IncomingRequest = Request<unknown, IncomingRequestCfProperties>;

export const [SITE] = CONFIG.cors.allowedOrigins;
export const FOREIGN_ORIGIN = 'https://example.com';
export const LANGUAGES = CONFIG.localization.supportedLocales;
export const MAX_BODY_BYTES = CONFIG.validation.maxRequestBodySize;
export const WAITS = CONFIG.email.autoReplyWaits;

/** The queue of the auto-replies, by the name wrangler.jsonc gives it. */
export const QUEUE = 'artek-auto-replies';

// ── The visitor ──────────────────────────────────────────────────────────────

/** A form the worker accepts, as the site's ContactForm sends it. */
export const FORM = {
	name: 'Ayşe Yılmaz',
	email: 'ziyaretci@example.com',
	phone: '+90 555 000 00 00',
	company: 'Örnek Atölye',
	subject: 'Bilgi isteği',
	message: 'Birinci satır\nikinci satır',
	turnstileToken: 'suite-solved-challenge',
	locale: 'tr',
};

/** Where the form was sent from, as Cloudflare tells the worker. */
export const VISITOR_IP = '203.0.113.77';

/** What the worker holds of a form until its auto-reply is out. */
export const REPLY: AutoReply = { id: '7b0c1c0e-0000-4000-8000-000000000001', to: FORM.email, locale: 'tr' };

// ── What the worker reaches for ──────────────────────────────────────────────
// Turnstile's siteverify, Resend and the queue, each answered here for as long
// as one call of the worker lasts. The addresses are written out again rather
// than read from the source, so that a change to one shows up as a call that
// has no answer.

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const RESEND = 'https://api.resend.com/emails';

/** What siteverify says of a challenge, in Turnstile's own shape. */
export interface Verdict {
	success: boolean;
	hostname?: string;
	'error-codes'?: string[];
}

/** An answer a test writes itself. A body that is a string goes out as it is. */
export interface OwnAnswer {
	status: number;
	body: unknown;
}

/**
 * What an address does when it is asked, if it does not answer: it cannot be
 * reached at all, or it says nothing until the worker gives up.
 */
export type NoAnswer = 'unreachable' | 'silent';

/** What the suite has the worker meet during one call. */
export interface Settings {
	/** The verdict of siteverify, or what it does instead. Without it the challenge was solved on the site. */
	turnstile?: Verdict | OwnAnswer | NoAnswer;
	/** What Resend answers. Without it Resend takes every mail. */
	resend?: OwnAnswer | NoAnswer;
	/** What the queue does. Without it the queue takes the message. */
	queue?: 'refuses' | 'silent';
	/** Bindings of the worker that differ from the ones vitest.config.mts pins. */
	bindings?: Partial<Env>;
}

/** What the worker asked siteverify, as the fake received it. */
export interface Challenge {
	method: string;
	contentType: string;
	body: Record<string, unknown>;
	/** Whether the request came with a limit that would end it. */
	isLimited: boolean;
}

/** A mail the worker handed to Resend, as the fake received it. */
export interface Mail {
	from: string;
	to: string | string[];
	reply_to?: string;
	subject: string;
	html: string;
	headers: Headers;
	/** Every field the mail was given, by name. */
	fields: string[];
	isLimited: boolean;
}

/** A line of the worker's log, taken apart, with the console method that wrote it. */
export type LogLine = { method: string; level: string; event: string; message?: string } & Record<string, unknown>;

/** What the worker did during one call. */
export interface Deeds {
	challenges: Challenge[];
	mails: Mail[];
	queued: AutoReply[];
	/** The three of them by name, in the order they were reached for. */
	steps: string[];
	log: LogLine[];
	/** The same log, as it was written. */
	written: string;
	/** The time limits the worker asked for, in milliseconds. */
	limits: number[];
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * A call that is left without an answer: it ends when the limit it came with
 * runs out. One that came with none would wait for ever, so it is answered
 * with `instead`, and the test reads `isLimited`.
 */
function unanswered(instead: Response, signal?: AbortSignal | null): Promise<Response> {
	if (!signal) return Promise.resolve(instead);
	return new Promise<Response>((_, reject) => {
		const giveUp = () => reject(signal.reason);
		if (signal.aborted) giveUp();
		else signal.addEventListener('abort', giveUp, { once: true });
	});
}

const isOwnAnswer = (answer: object): answer is OwnAnswer => 'status' in answer;
const respond = ({ status, body }: OwnAnswer) =>
	typeof body === 'string' ? new Response(body, { status }) : Response.json(body, { status });

/**
 * What `run` makes of the worker while this file stands in for everything the
 * worker reaches for, and what the worker did meanwhile. `run` is given the
 * bindings to call it with.
 *
 * Where something is left without an answer, every limit the worker asks for
 * is one of 20 ms, and the length it asked for is kept: a test says what a
 * limit is without waiting it out.
 */
export async function during<T>(settings: Settings, run: (bindings: Env, deeds: Deeds) => Promise<T>): Promise<Deeds & { result: T }> {
	const { turnstile = { success: true, hostname: new URL(SITE).hostname }, resend, queue } = settings;
	const deeds: Deeds = { challenges: [], mails: [], queued: [], steps: [], log: [], written: '', limits: [] };
	const strays: string[] = [];

	const outbound = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
		const url = typeof input === 'string' || input instanceof URL ? String(input) : input.url;
		const method = init?.method ?? 'GET';
		const headers = new Headers(init?.headers);
		const isLimited = Boolean(init?.signal);

		if (url === SITEVERIFY) {
			const body = JSON.parse(String(init?.body)) as Challenge['body'];
			deeds.steps.push('siteverify');
			deeds.challenges.push({ method, contentType: headers.get('content-type') ?? '', body, isLimited });
			if (turnstile === 'unreachable') throw new TypeError('the suite took siteverify off the network');
			if (turnstile === 'silent') return unanswered(Response.json({ success: true, hostname: new URL(SITE).hostname }), init?.signal);
			// The rest of what Turnstile sends is there as well, for the worker to look past.
			if (!isOwnAnswer(turnstile)) return Response.json({ 'error-codes': [], challenge_ts: '2026-12-31T00:00:00.000Z', ...turnstile });
			return respond(turnstile);
		}

		if (url === RESEND && method === 'POST') {
			const mail = JSON.parse(String(init?.body)) as Mail;
			const fields = Object.keys(mail).filter((field) => mail[field as keyof Mail] !== undefined);
			deeds.steps.push('mail');
			deeds.mails.push({ ...mail, headers, fields, isLimited });
			if (resend === 'unreachable') throw new TypeError('the suite took Resend off the network');
			const taken = { status: 200, body: { id: crypto.randomUUID() } };
			return resend === 'silent' ? unanswered(respond(taken), init?.signal) : respond(resend ?? taken);
		}

		strays.push(`${method} ${url}`);
		throw new TypeError(`the suite does not answer ${method} ${url}`);
	};

	// The queue takes what can be cloned, as the real one does, and hands it over
	// later: the suites do that themselves (`handOver`), so that no message of one
	// test is delivered during another.
	const fakeQueue = {
		send: async (message: AutoReply) => {
			deeds.steps.push('queue');
			if (queue === 'refuses') throw new Error('Too Many Requests');
			if (queue === 'silent') await new Promise<never>(() => {});
			deeds.queued.push(structuredClone(message));
		},
	} as unknown as Queue<AutoReply>;

	const isSilent = [turnstile, resend, queue].includes('silent');
	const timeout = AbortSignal.timeout.bind(AbortSignal);
	const spies = [
		vi.spyOn(globalThis, 'fetch').mockImplementation(outbound as typeof fetch),
		vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms: number) => {
			deeds.limits.push(ms);
			return timeout(isSilent ? 20 : ms);
		}),
		...(['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
			vi.spyOn(console, method).mockImplementation((...parts: unknown[]) => {
				const line = parts.map(String).join(' ');
				deeds.written += `${line}\n`;
				deeds.log.push({ method, ...(JSON.parse(line) as Omit<LogLine, 'method'>) } as LogLine);
			}),
		),
	];
	try {
		// Laid over by their descriptors, so that a binding which breaks when it is
		// read does so in the worker and not here.
		const bindings: Env = Object.defineProperties(
			{ ...env, AUTO_REPLIES: fakeQueue },
			Object.getOwnPropertyDescriptors(settings.bindings ?? {}),
		);
		const result = await run(bindings, deeds);
		// Refused where it was made. The worker answers for a call that failed, so
		// the test is ended here, whatever became of it.
		expect(strays.length === 0, `the worker called out: ${strays.join(', ')}`);
		return { ...deeds, result };
	} finally {
		for (const spy of spies) spy.mockRestore();
	}
}

// ── A form that is sent ──────────────────────────────────────────────────────

export interface CallOptions extends Settings {
	method?: string;
	origin?: string | null;
	path?: string;
	headers?: Record<string, string>;
	body?: string | ReadableStream<Uint8Array> | null;
}

/** What the worker answered, read to its end, and what it did meanwhile. */
export interface Answered extends Deeds {
	status: number;
	headers: Headers;
	text: string;
	json: { success?: boolean; message?: string; error?: string };
}

/**
 * One request to the worker, sent from the site unless it says otherwise. A
 * body given as text declares its length, as a client that holds the whole
 * body does. A body given as a stream declares none.
 */
export async function call(options: CallOptions = {}): Promise<Answered> {
	const { method = 'POST', origin = SITE, path = '', headers = {}, body = null, ...settings } = options;
	const sent = new Headers({ 'CF-Connecting-IP': VISITOR_IP });
	if (origin !== null) sent.set('Origin', origin);
	if (body !== null) sent.set('Content-Type', 'application/json');
	if (typeof body === 'string') sent.set('Content-Length', String(new TextEncoder().encode(body).byteLength));
	for (const [name, value] of Object.entries(headers)) sent.set(name, value);

	const { result, ...deeds } = await during(settings, async (bindings) => {
		const response = await worker.fetch(new IncomingRequest(new URL(path, ADDRESS), { method, headers: sent, body }), bindings);
		return { status: response.status, headers: response.headers, text: await response.text() };
	});
	let json: Answered['json'] = {};
	try {
		json = JSON.parse(result.text) as Answered['json'];
	} catch {
		// not JSON; the assertions say so where it matters
	}
	return { ...deeds, ...result, json };
}

/** The form with the changes a test makes to it, sent from the site. A field given as undefined is left out. */
export const submit = (changes: Record<string, unknown> = {}, options: CallOptions = {}) =>
	call({ body: JSON.stringify({ ...FORM, ...changes }), ...options });

/** A body that arrives in pieces and declares no length. `sent.isRead` says that it was read to its end. */
export function inPieces(
	text: string,
	{ size = 4096, sent = {} as { isRead?: boolean }, breaksAfter = Infinity } = {},
): ReadableStream<Uint8Array> {
	const bytes = new TextEncoder().encode(text);
	let offset = 0;
	return new ReadableStream<Uint8Array>(
		{
			async pull(controller) {
				await sleep(0);
				if (offset >= breaksAfter) {
					controller.error(new Error('the suite broke the upload off'));
				} else if (offset >= bytes.byteLength) {
					sent.isRead = true;
					controller.close();
				} else {
					controller.enqueue(bytes.slice(offset, offset + size));
					offset += size;
				}
			},
		},
		{ highWaterMark: 0 },
	);
}

// ── A batch of the queue ─────────────────────────────────────────────────────

/** What became of a message: it is done with, it waits for so many seconds, or nobody said. */
export type Fate = 'done' | 'unsaid' | number;

export interface HandedOver extends Deeds {
	fates: Fate[];
	/** What became of the first message, where there is one. */
	fate: Fate;
}

/** The queue handing messages to the worker, each at the try it is at, as the runtime hands a batch over. */
export async function handOver(messages: { body: AutoReply; attempts?: number }[], settings: Settings = {}): Promise<HandedOver> {
	const { result: fates, ...deeds } = await during(settings, async (bindings) => {
		const batch = createMessageBatch<AutoReply>(
			QUEUE,
			messages.map(({ body, attempts = 1 }, index) => ({ id: `message-${index}`, timestamp: new Date(), attempts, body })),
		);
		// The runtime's record of a batch says which messages are to come back, and
		// not after how long: that is read where the worker says it.
		const retries = batch.messages.map((message) => vi.spyOn(message, 'retry'));
		await worker.queue(batch, bindings);
		const { explicitAcks, retryMessages } = await getQueueResult(batch, createExecutionContext());
		return batch.messages.map(({ id }, index): Fate => {
			if (retryMessages.some(({ msgId }) => msgId === id)) return retries[index].mock.calls[0][0]?.delaySeconds ?? 0;
			return explicitAcks.includes(id) ? 'done' : 'unsaid';
		});
	});
	return { ...deeds, fates, fate: fates[0] };
}

/** One auto-reply handed over at the given try. */
export const tryReply = (attempts: number, settings: Settings = {}, reply: AutoReply = REPLY) =>
	handOver([{ body: reply, attempts }], settings);

// ── Assertion helpers ────────────────────────────────────────────────────────
// The suite's own, and they throw: a failure reads as a sentence of its own
// ("status is 200, expected 204"). `expect` here is not Vitest's.

export function expect(condition: unknown, detail: string): asserts condition {
	if (!condition) throw new Error(detail);
}

export function same(actual: unknown, expected: unknown, label: string): void {
	const [is, wanted] = [JSON.stringify(actual), JSON.stringify(expected)];
	expect(is === wanted, `${label} is ${is}, expected ${wanted}`);
}

export const header = (r: Answered, name: string) => r.headers.get(name) ?? '';

/** A refusal in the shape the site's ContactForm reads: `{ error }` and nothing beside it, open to the site. */
export function refused(r: Answered, status: number, error: string): void {
	same([r.status, r.json], [status, { error }], 'the answer');
	same(header(r, 'content-type'), 'application/json; charset=utf-8', 'Content-Type');
	same(header(r, 'access-control-allow-origin'), SITE, 'Allow-Origin');
}

/** No mail went out and none is to follow. */
export function sentNothing(r: Deeds): void {
	same([r.mails.length, r.queued.length], [0, 0], 'mails sent and queued');
}

/** The names of the log's lines, in order. */
export const events = (r: Deeds) => r.log.map((line) => line.event);

// The two languages are told apart by their letters, not by their wording, so
// a copy edit in src/translations.ts does not break a suite. A sentence that
// counts characters may have no letter of its own, and is told by that word.
export function inLanguage(text: string, language: string): void {
	const isTurkish = /[çğıöşüÇĞİÖŞÜ]|\bkarakter\b/.test(text);
	expect(isTurkish === (language === 'tr'), `not in the language "${language}": ${text}`);
}
