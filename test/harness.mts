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
 * What the worker's suites share.
 *
 * Every suite under test/ meets the worker the same way: its own module is
 * imported and its handler is called with a request and a set of bindings,
 * inside the Workers runtime, while the addresses the worker calls are
 * answered here instead of on the network. This file is that common ground:
 * the bindings, the fake gateway, site and Turnstile, the requests, the turns
 * and the assertions. A suite holds what it asserts and nothing else.
 *
 * It is not a suite itself. vitest.config.mts lists the suites by name, and
 * this file is not among them.
 */

import { createHmac, randomUUID } from 'node:crypto';

import { createScheduledController } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { vi } from 'vitest';

import { CONFIG } from '../src/config';
import worker from '../src/index';
import type { Env } from '../src/types';

// The worker's address in a request. Nothing listens on it: the handler is
// called in place, with a request typed as the runtime hands one over.
const BASE = 'https://ai-worker.test';
const IncomingRequest = Request<unknown, IncomingRequestCfProperties>;

// The worker's own configuration, read where the worker reads it: the two
// endpoints, the limits on what a client may send, what the model is asked
// for, and the origins that may call. What the contract promises about them
// is said once, in the first section of contract.mts.
export const { chat: CHAT, session: SESSION, conversation: CONVERSATION } = CONFIG.endpoints;
export const MAX_BODY_BYTES = CONFIG.validation.maxRequestBodySize;
export const MAX_MESSAGE_BYTES = CONFIG.validation.maxMessageLength;
export const MODEL = CONFIG.claude.model;
export const MAX_TOKENS = CONFIG.claude.maxTokens;

export const [ALLOWED_ORIGIN] = CONFIG.cors.allowedOrigins;
export const [DEV_ORIGIN] = CONFIG.cors.devOrigins;
export const FOREIGN_ORIGIN = 'https://example.com';

// The site's hostname, as Turnstile reports it for a challenge solved there.
export const SITE_HOSTNAME = new URL(ALLOWED_ORIGIN).hostname;

// The suite's own gateway and site. The name resolves nowhere: both are
// answered in this file.
export const UPSTREAM = 'https://suite-upstream.test';
export const GATEWAY_TOKEN = 'suite-gateway-token';

// ── What travels ─────────────────────────────────────────────────────────────
// Typed as the contract states it, the way the worker types what it parses.
// The assertions are what hold the worker to these shapes: a field that is
// not there fails them when the suite runs, not when it compiles.

export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

/** The error envelope: `{ error: { type, message, details? }, status }`. */
export interface Envelope {
  error: { type: string; message: string; details: { field: string; message: string }[] };
  status: number;
}

/** A response of the worker, read to its end. */
export interface Called {
  status: number;
  headers: Headers;
  text: string;
  json: Envelope | null;
  answeredAt: number;
}

/**
 * A chat response with its stream taken apart. `done` is there on a turn that
 * was answered and `failure` on one that was not: a test says which it expects
 * through `names` before it reads either.
 */
export interface Turn extends Called {
  names: string;
  deltas: string[];
  answer: string;
  done: {
    id: string;
    model: string;
    usage: { input_tokens: number; output_tokens: number };
    duration_ms: number;
  };
  failure: { error: { type: string; message: string }; status: number };
  /** The `incomplete` event, when the model stopped short of a whole answer. */
  stopped: { reason: string; message: string };
}

/** What the worker sent the model, as the fake received it. */
export interface ModelRequest {
  headers: Record<string, string | undefined>;
  body: {
    stream: boolean;
    model: string;
    max_tokens: number;
    output_config?: { effort?: string };
    thinking?: unknown;
    temperature?: number;
    top_p?: number;
    top_k?: number;
    /** The breakpoint of the whole request, which caches the conversation. */
    cache_control?: { type: string; ttl?: string };
    system: { type: string; text: string; cache_control?: { type: string; ttl?: string } }[];
    /** The conversation, then today's date in a message of the system role. */
    messages: { role: 'user' | 'assistant' | 'system'; content: string }[];
  };
  messageId: string;
}

/** One row of conversation_logs (migrations/0001), as this worker writes it. */
export interface Block {
  id: number;
  chain_id: string;
  block_hash: string;
  prev_hash: string | null;
  block_index: number;
  context_hash: string;
  user_message: string;
  assistant_response: string;
  locale: string;
  model: string;
  tokens_in: number;
  tokens_out: number;
  latency_ms: number;
  created_at: number;
  ip: string | null;
  cf_ray: string | null;
  cf_colo: string | null;
  cf_asn: number | null;
  cf_as_organization: string | null;
  cf_country: string | null;
  cf_region: string | null;
  cf_region_code: string | null;
  cf_city: string | null;
  cf_postal_code: string | null;
  cf_latitude: number | null;
  cf_longitude: number | null;
  cf_timezone: string | null;
  cf_continent: string | null;
}

// ── The suite's own bindings ─────────────────────────────────────────────────
// vitest.config.mts pins every variable the worker reads: a signing key it
// generates for the run, production, and no gateway token. That is what the
// worker is called with (WITHOUT_GATEWAY) until a suite says otherwise;
// WITH_GATEWAY adds a gateway and a site of the suite's own.

export const SIGNING_KEY = env.SESSION_SIGNING_KEY;
export const CONVERSATION_SIGNING_KEY = env.CONVERSATION_SIGNING_KEY;
export const DATABASE = env.AI_LOGS_DB;

/**
 * A session counter that lets every request through, which the suites are
 * called with unless they name another. They send dozens of turns a second,
 * and tokens minted in the same second are the same token, so the counter
 * wrangler.jsonc declares would refuse them for a reason none of them is
 * about. limits.mts calls the worker with that counter where it says so.
 */
export const UNCOUNTED: RateLimit = { limit: async () => ({ success: true }) };

export const WITHOUT_GATEWAY: Env = { ...env, SESSION_RATE_LIMITER: UNCOUNTED };
export const WITH_GATEWAY: Env = {
  ...WITHOUT_GATEWAY,
  CF_AIG_TOKEN: GATEWAY_TOKEN,
  ANTHROPIC_BASE_URL: `${UPSTREAM}/anthropic`,
  LLMS_FULL_BASE_URL: UPSTREAM,
};

/** What the worker is called with, until a suite says otherwise. */
let bindings = WITHOUT_GATEWAY;

/** From here on the worker is called with these bindings. */
export function useBindings(next: Env): void {
  bindings = next;
}

export async function countBlocks(): Promise<number> {
  const counted = DATABASE.prepare('SELECT count(*) AS blocks FROM conversation_logs');
  const row = await counted.first<{ blocks: number }>();
  return row?.blocks ?? -1;
}

export async function readBlocks(): Promise<Block[]> {
  const { results } = await DATABASE.prepare('SELECT * FROM conversation_logs ORDER BY id').all<Block>();
  return results;
}

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// ── The suite's own gateway, site and Turnstile ──────────────────────────────
// One function answers both hosts the worker calls during a turn, in place of
// `fetch` while the worker handles a request. As the gateway it speaks the
// model's streaming protocol (the events and the error bodies
// @anthropic-ai/sdk reads); as the site it serves the two context files. It
// keeps every request it receives, and the first word of the visitor's last
// message can ask it to misbehave: `[429]`, `[401]`, `[403]`, `[500]`,
// `[empty]`, `[cut]`, `[stall]`, and as the gateway itself `[rate]` (its rate
// limit), `[spend]` (its budget used up), `[misnamed]` and `[keyless]` (no stored
// key of the provider, under the name asked for or at all) and `[unanswered]` (a
// provider that did not answer it). `[slow]` pauses for SLOW_MS after the first
// piece of the answer. It stops short of a whole answer on
// `[length]` and `[spent]` (its length, after some text or before any),
// `[refusal]` (declined, in the category `cyber`) and `[paused]` (a stop
// the worker does not expect). `[cap]`, `[listed]` and `[blocked]` are a policy of
// the gateway, its budget used up and a request it does not allow. `[billing]`,
// `[tier]`, `[limit]`, `[workspace]` and `[credit]` are the provider refusing for
// money. A test that needs an answer of another form writes it itself
// (`answeringWith`).
// The provider's failures repeat the
// question back wherever they carry a sentence of their own: `[quoted]` refuses
// the request with it, `[denied]` does so as the gateway, `[midway]` ends an
// answer that has begun with an error that holds it, and `[garbled]` sends a
// piece that is not JSON and holds it.
//
// The same function answers Turnstile's siteverify, at its own address, but
// only while a suite has said what it answers (`upstream.turnstile`). The rest
// of the time that address is one more that nobody answers here, so a suite
// that opens no session cannot reach Turnstile unnoticed.
//
// The site's own address, where the worker reads the context when it is given
// no other, is answered the same way while a suite asks for it
// (`onTheSiteItself`).

export const CONTEXT: Record<string, string> = {
  tr: '# Sahte site\n\nBağlam: çay ve ışık.\n',
  en: '# Fake site\n\nContext: tea and light.\n',
};
export const FAKE_MODEL = 'suite-model';
export const FAKE_USAGE = { input_tokens: 25, cache_creation_input_tokens: 4000, cache_read_input_tokens: 300 };
export const FAKE_OUTPUT_TOKENS = 17;
/** How long `[slow]` pauses after the first piece of the answer, in milliseconds. */
export const SLOW_MS = 250;
const UPSTREAM_ERRORS: Record<string, string> = {
  429: 'rate_limit_error',
  401: 'authentication_error',
  403: 'permission_error',
  500: 'api_error',
};
/**
 * The gateway's own refusals, in the envelope it sends its errors in. `rate`, its
 * rate limit, and `misnamed`, a name no key is stored under, are as the site's
 * gateway sent them on 2026-12-24. The others have not been seen from it. `spend` is a budget used up, with the sentence
 * Cloudflare's documentation gives for it, which gives no code. `keyless` and
 * `unanswered` have both, the code and the sentence, from its list of errors
 * (developers.cloudflare.com/ai-gateway/reference/troubleshooting, read on
 * 2026-12-29).
 */
const GATEWAY_REFUSALS: Record<string, { status: number; code?: number; message: string }> = {
  rate: { status: 429, code: 2003, message: 'Rate limited' },
  spend: { status: 429, message: 'Spending limit exceeded' },
  misnamed: { status: 400, code: 2040, message: "Provider 'anthropic' has no BYOK credential named 'no-such-alias'. Configured aliases: 'default'" },
  keyless: { status: 400, code: 2044, message: 'Customer-provided provider credentials are required for this request' },
  unanswered: { status: 400, code: 2005, message: 'Failed to get response from provider' },
};
/**
 * The provider refusing for money, as its documentation says it does it
 * (platform.claude.com/docs, "Errors" and "Rate limits", read on 2026-12-28).
 * None of them has been seen from it. The cap of the usage tier is told by a
 * code, the limits an organization sets itself by the beginning of a sentence.
 * The sentence of `credit`, the prepaid credit used up, is not in those pages:
 * it is the one the provider's users report.
 */
const PROVIDER_REFUSALS: Record<string, { status: number; type: string; message: string; code?: string }> = {
  billing: { status: 402, type: 'billing_error', message: 'There is an issue with billing.' },
  tier: { status: 429, type: 'rate_limit_error', message: 'A cap was reached.', code: 'enforced_spend_limit_reached' },
  limit: { status: 400, type: 'invalid_request_error', message: 'You have reached your specified API usage limits.' },
  workspace: { status: 400, type: 'invalid_request_error', message: 'You have reached your specified workspace API usage limits.' },
  credit: { status: 400, type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' },
};
/**
 * What a policy of the gateway answers with, as its documentation shows it
 * (developers.cloudflare.com/ai-gateway/features/policies, read on 2026-12-28):
 * the spending caps are policies. `error` is one object here and no list.
 * `listed` is the same cap with the sentence in the list of the older envelope
 * and nowhere else. The suite made that one up.
 */
const POLICY_REFUSALS: Record<string, { status: number; error: unknown }> = {
  listed: { status: 429, error: [{ message: 'Spending limit exceeded' }] },
  cap: { status: 429, error: { message: 'Spending limit exceeded', bucket: 'company:all', spent: 20.04, limit: 20 } },
  blocked: { status: 403, error: { message: 'Access denied by policy' } },
};
/** The code of `[denied]`, the gateway's refusal of a request. The suite made it up. */
export const DENIED = 2999;
/** How the fake stops when it is asked to stop short of a whole answer. */
const STOP_REASONS: Record<string, string> = {
  length: 'max_tokens',
  spent: 'max_tokens',
  refusal: 'refusal',
  paused: 'pause_turn',
};

/**
 * What the fake says to a message, in the pieces it streams them in. The
 * leading and trailing spaces, the line break and the echoed question are
 * there to be carried through untouched.
 */
export const answerParts = (question: string) => [' Yanıt', ': ', question, '\n', 'ikinci satır ✓', ' '];

/** What siteverify says of a challenge, in Turnstile's own shape. */
export interface Verdict {
  'success': boolean;
  'hostname'?: string;
  'error-codes'?: string[];
}

/**
 * What siteverify does when it is asked: it answers with a verdict, it cannot
 * be reached at all, or it says nothing until the worker gives up.
 */
export type Turnstile = Verdict | 'unreachable' | 'silent';

/** What the worker sent siteverify, as the fake received it. */
export interface SiteverifyRequest {
  contentType: string;
  body: Record<string, unknown>;
}

/** One request for the site context, as the fake received it. */
export interface ContextCall {
  url: string;
  cache: string | undefined;
}

/** An answer a test writes itself, in place of the model's. A body that is a string goes out as it is, as text. */
export interface OwnAnswer {
  status: number;
  body: unknown;
}

export interface Upstream {
  /**
   * What the site does when it is asked. `missing` is a site that does not serve
   * the text yet, `page` one that answers with a page in its place, and
   * `silent` leaves the request unanswered.
   */
  contextMode: 'ok' | 'fail' | 'missing' | 'empty' | 'page' | 'silent';
  contextRequests: string[];
  /** The same requests in full: where each went and how it was asked for. */
  contextCalls: ContextCall[];
  /** Whether the site's own address is answered here as well. */
  siteItself: boolean;
  modelRequests: ModelRequest[];
  /** What the model's side answers while a test says it itself. */
  ownAnswer: OwnAnswer | null;
  /** Null, and siteverify is not answered here. */
  turnstile: Turnstile | null;
  siteverifyRequests: SiteverifyRequest[];
  /** Calls that were to be left unanswered and came with no limit to end them. */
  unlimited: string[];
  /** Calls to the model the worker gave up on while the answer was stalled. */
  givenUp: number;
  /** Ends an answer that is still stalled, so that nothing is left open. */
  hangUp: (() => void) | null;
  /** Calls to an address this file does not answer. */
  strays: string[];
}

export const upstream: Upstream = {
  contextMode: 'ok',
  contextRequests: [],
  contextCalls: [],
  siteItself: false,
  modelRequests: [],
  ownAnswer: null,
  turnstile: null,
  siteverifyRequests: [],
  unlimited: [],
  givenUp: 0,
  hangUp: null,
  strays: [],
};

/** What `run` makes while the model's side answers with `answer`. */
export async function answeringWith<T>(answer: OwnAnswer, run: () => Promise<T>): Promise<T> {
  upstream.ownAnswer = answer;
  try {
    return await run();
  } finally {
    upstream.ownAnswer = null;
  }
}

const encoder = new TextEncoder();
const eventOf = (data: Record<string, unknown> & { type: string }) =>
  encoder.encode(`event: ${data.type}\ndata: ${JSON.stringify(data)}\n\n`);

function answerAsModel(record: ModelRequest, signal?: AbortSignal | null): Response {
  if (upstream.ownAnswer) {
    const { status, body } = upstream.ownAnswer;
    return typeof body === 'string' ? new Response(body, { status }) : Response.json(body, { status });
  }

  // The visitor's last message: the worker sends today's date after it.
  const question = [...record.body.messages].reverse().find((message) => message.role === 'user')?.content ?? '';
  const directive = question.match(/^\[(\w+)]/)?.[1] ?? '';

  if (UPSTREAM_ERRORS[directive]) {
    const error = { type: UPSTREAM_ERRORS[directive], message: `refused by the suite: ${question}` };
    const headers = { 'content-type': 'application/json', 'request-id': record.messageId };
    const body = JSON.stringify({ type: 'error', error, request_id: record.messageId });
    return new Response(body, { status: Number(directive), headers });
  }

  if (directive === 'denied') {
    const error = [{ code: DENIED, message: `denied: ${question}` }];
    return Response.json({ success: false, error, internalCode: DENIED, message: error[0].message }, { status: 400 });
  }
  if (directive === 'quoted') {
    const error = { type: 'invalid_request_error', message: `messages.0.content: ${question}` };
    const headers = { 'content-type': 'application/json', 'request-id': record.messageId };
    return new Response(JSON.stringify({ type: 'error', error }), { status: 400, headers });
  }

  const unpaid = PROVIDER_REFUSALS[directive];
  if (unpaid) {
    const { status, type, message, code } = unpaid;
    const error = { type, message: `${message} ${question}`, ...(code === undefined ? {} : { details: { error_code: code } }) };
    const headers = { 'content-type': 'application/json', 'request-id': record.messageId };
    return new Response(JSON.stringify({ type: 'error', error, request_id: record.messageId }), { status, headers });
  }

  const policy = POLICY_REFUSALS[directive];
  if (policy) return Response.json({ success: false, error: policy.error }, { status: policy.status });

  const refusal = GATEWAY_REFUSALS[directive];
  if (refusal) {
    const { status, code, message } = refusal;
    const coded = code === undefined ? {} : { code };
    const body = JSON.stringify({
      success: false,
      result: [],
      messages: [],
      error: [{ ...coded, message }],
      name: 'AiGatewayError',
      httpCode: status,
      ...(code === undefined ? {} : { internalCode: code }),
      message,
      description: message,
    });
    return new Response(body, { status, headers: { 'content-type': 'application/json' } });
  }

  const usage = { ...FAKE_USAGE, output_tokens: 1 };
  const message = { id: record.messageId, type: 'message', role: 'assistant', model: FAKE_MODEL };
  Object.assign(message, { content: [], stop_reason: null, stop_sequence: null, usage });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (data: Parameters<typeof eventOf>[0]) => controller.enqueue(eventOf(data));
      send({ type: 'message_start', message });

      if (directive !== 'empty' && directive !== 'spent') {
        send({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
        for (const [index, text] of answerParts(question).entries()) {
          if (directive === 'stall' && index === 1) {
            // One piece was said. Nothing follows until the worker gives up on
            // the call, or the suite hangs up. The worker may have given up
            // already, while that piece was on its way.
            let open = true;
            const end = (reason: unknown, heard: boolean) => {
              if (!open) return;
              open = false;
              if (heard) upstream.givenUp += 1;
              controller.error(reason);
            };
            upstream.hangUp = () => end(new Error('the suite hung up'), false);
            if (signal?.aborted) end(signal.reason, true);
            else signal?.addEventListener('abort', () => end(signal.reason, true), { once: true });
            return;
          }
          if (directive === 'midway' && index === 1) {
            send({ type: 'error', error: { type: 'overloaded_error', message: `busy with: ${question}` } });
            controller.close();
            return;
          }
          if (directive === 'garbled' && index === 1) {
            controller.enqueue(encoder.encode(`event: content_block_delta\ndata: ["${question}", x]\n\n`));
            controller.close();
            return;
          }
          if (directive === 'cut' && index === 2) {
            controller.error(new Error('the suite cut the stream'));
            return;
          }
          send({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } });
          await sleep(directive === 'slow' && index === 0 ? SLOW_MS : 5);
        }
        send({ type: 'content_block_stop', index: 0 });
      }

      const stopReason = STOP_REASONS[directive] ?? 'end_turn';
      const stopDetails =
        stopReason === 'refusal' ? { type: 'refusal', category: 'cyber', explanation: null } : null;
      const delta = { stop_reason: stopReason, stop_sequence: null, stop_details: stopDetails };
      send({ type: 'message_delta', delta, usage: { output_tokens: FAKE_OUTPUT_TOKENS } });
      send({ type: 'message_stop' });
      controller.close();
    },
  });

  const headers = { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' };
  return new Response(stream, { headers });
}

// Turnstile's siteverify, at the address the worker is built against. Written
// out again here rather than read from src/session/turnstile.ts, so that a
// change to it shows up as a call nobody answers.
const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * A call that is left unanswered: it ends when the limit it came with runs
 * out. A call that came with none would wait for ever, so it is noted and
 * handed `instead`, for a test to fail on the note.
 */
function unanswered(what: string, instead: Response, signal?: AbortSignal | null): Promise<Response> {
  if (!signal) {
    upstream.unlimited.push(what);
    return Promise.resolve(instead);
  }
  return new Promise<Response>((_, reject) => {
    const giveUp = () => reject(signal.reason);
    if (signal.aborted) giveUp();
    else signal.addEventListener('abort', giveUp, { once: true });
  });
}

async function answerOutbound(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  const method = init?.method ?? 'GET';
  const ours = url.origin === UPSTREAM;
  const theSite = upstream.siteItself && url.origin === ALLOWED_ORIGIN;

  const text = /^\/([^/]+)\/llms-full\.txt$/.exec(url.pathname);
  if ((ours || theSite) && method === 'GET' && text !== null) {
    upstream.contextRequests.push(url.pathname);
    upstream.contextCalls.push({ url: url.href, cache: init?.cache });
    if (upstream.contextMode === 'silent') {
      return unanswered('context', new Response('unavailable', { status: 500 }), init?.signal);
    }
    const [, locale] = text;
    if (upstream.contextMode === 'fail' || CONTEXT[locale] === undefined) {
      return new Response('unavailable', { status: 500 });
    }
    if (upstream.contextMode === 'missing') return new Response('Not Found', { status: 404 });
    if (upstream.contextMode === 'page') {
      return new Response('<!doctype html><title>Sign in</title>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
    }
    const body = upstream.contextMode === 'empty' ? ' \n' : CONTEXT[locale];
    return new Response(body, { headers: { 'content-type': 'text/markdown; charset=utf-8' } });
  }

  if (ours && method === 'POST' && url.pathname === '/anthropic/v1/messages') {
    const record: ModelRequest = {
      headers: Object.fromEntries(new Headers(init?.headers)),
      body: JSON.parse(String(init?.body)) as ModelRequest['body'],
      messageId: `msg_suite_${randomUUID()}`,
    };
    upstream.modelRequests.push(record);
    return answerAsModel(record, init?.signal);
  }

  const { turnstile } = upstream;
  if (url.href === SITEVERIFY && method === 'POST' && turnstile !== null) {
    upstream.siteverifyRequests.push({
      contentType: new Headers(init?.headers).get('content-type') ?? '',
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    });
    if (turnstile === 'unreachable') {
      throw new TypeError('the suite took siteverify off the network');
    }
    if (turnstile === 'silent') {
      const agreeing: Verdict = { success: true, hostname: SITE_HOSTNAME };
      return unanswered('siteverify', Response.json(agreeing), init?.signal);
    }
    return Response.json(turnstile);
  }

  // None of the addresses this file answers. It is refused here, and the suite
  // that is running fails on it at the end (its `afterAll`).
  upstream.strays.push(`${method} ${url.href}`);
  throw new TypeError(`the suite does not answer ${method} ${url.href}`);
}

// ── Requests ─────────────────────────────────────────────────────────────────

export function b64url(value: string | Buffer): string {
  return (typeof value === 'string' ? Buffer.from(value) : value).toString('base64url');
}

/**
 * A session token in the worker's own format (src/session/token.ts):
 * base64url(payload) + '.' + base64url(HMAC-SHA-256 over the encoded payload).
 * Written out again here rather than imported, so a change to the wire format
 * shows up as a failure instead of travelling along silently.
 */
export function mintConversationKey(
  payload: Record<string, unknown> = {},
  key: string = CONVERSATION_SIGNING_KEY,
  purpose = 'conversation.',
): string {
  const now = Math.floor(Date.now() / 1000);
  const encoded = b64url(JSON.stringify({ cid: randomUUID(), iat: now, ...payload }));
  return `${encoded}.${b64url(createHmac('sha256', key).update(purpose + encoded).digest())}`;
}

/** The conversation id a key carries, read back out of it. */
export const cidOf = (key: string) =>
  (JSON.parse(Buffer.from(key.split('.')[0], 'base64url').toString()) as { cid: string }).cid;

/**
 * The conversation key a chat body carries unless a test names another. One
 * for the whole file: the histories a suite replays anchor under it.
 */
export const CONVERSATION_KEY = mintConversationKey();
export const CONVERSATION_ID = cidOf(CONVERSATION_KEY);

/**
 * The other ways of writing the last part of a signed value: `atob` reads each
 * of them as the same bytes. The last character of 32 bytes carries two spare
 * bits, so it has three neighbours; padding and white space are skipped.
 */
export function otherSpellings(signed: string): string[] {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const start = signed.slice(0, -1);
  const last = alphabet.indexOf(signed.slice(-1));
  const neighbours = [1, 2, 3].map((spare) => start + alphabet[(last & ~3) | spare]);
  return [...neighbours, `${signed}=`, `${signed.slice(0, -4)} ${signed.slice(-4)}`];
}

export function mintToken(payload: Record<string, unknown> = {}, key: string = SIGNING_KEY): string {
  const now = Math.floor(Date.now() / 1000);
  const encoded = b64url(JSON.stringify({ iat: now, exp: now + 600, ...payload }));
  return `${encoded}.${b64url(createHmac('sha256', key).update(encoded).digest())}`;
}

interface ChunkOptions {
  size?: number;
  pauseMs?: number;
  sent?: { lastChunkAt?: number };
}

/**
 * A body that arrives in pieces and declares no length. With a pause between
 * the pieces the upload is still arriving while the worker reads it;
 * `sent.lastChunkAt` then records when its last piece was handed over.
 */
export function chunked(text: string, { size = 16384, pauseMs = 0, sent = {} }: ChunkOptions = {}) {
  const bytes = Buffer.from(text);
  let offset = 0;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (offset >= bytes.length) {
        controller.close();
        return;
      }
      if (pauseMs > 0) await sleep(pauseMs);
      controller.enqueue(bytes.subarray(offset, offset + size));
      offset += size;
      if (offset >= bytes.length) sent.lastChunkAt = performance.now();
    },
  });
}

export interface CallOptions {
  method?: string;
  token?: string;
  origin?: string;
  headers?: Record<string, string>;
  body?: string | ReadableStream<Uint8Array>;
  /** For `chat`: the chat endpoint under another address, a query string say. */
  path?: string;
  /** The worker called with other bindings, for this one request. */
  bindings?: Env;
  /** What Cloudflare's network attached to the request (`request.cf`), when a suite says what. */
  cf?: Record<string, unknown>;
}

/**
 * One request to the worker: its handler, called with the request and the
 * bindings in use, or with the ones the request names, while this file
 * answers what the worker calls. `read` is handed the response and says how
 * much of it is read. A body given as text declares its length, as a client
 * that holds the whole body does; a body given as a stream declares none.
 */
export async function send<T>(
  pathname: string,
  options: CallOptions,
  read: (res: Response) => Promise<T>,
): Promise<T> {
  const { method = 'POST', token, origin, headers = {}, body, cf } = options;
  const requestHeaders = { ...headers };
  if (token !== undefined) requestHeaders.Authorization = `Bearer ${token}`;
  if (origin !== undefined) requestHeaders.Origin = origin;
  if (typeof body === 'string') {
    requestHeaders['Content-Type'] ??= 'application/json';
    requestHeaders['Content-Length'] = String(Buffer.byteLength(body));
  }
  const attached = cf as IncomingRequestCfProperties | undefined;
  const init = { method, headers: requestHeaders, body, cf: attached };
  const request = new IncomingRequest(BASE + pathname, init);

  const outbound = vi.spyOn(globalThis, 'fetch').mockImplementation(answerOutbound);
  try {
    return await read(await worker.fetch(request, options.bindings ?? bindings));
  } finally {
    outbound.mockRestore();
  }
}

/** One request to the worker, its response read to the end. */
export function call(pathname: string, options: CallOptions = {}): Promise<Called> {
  return send(pathname, options, async (res) => {
    const answeredAt = performance.now();
    const text = await res.text();
    let json: Envelope | null = null;
    try {
      json = JSON.parse(text) as Envelope;
    } catch {
      // not JSON; the assertions say so where it matters
    }
    return { status: res.status, headers: res.headers, text, json, answeredAt };
  });
}

/** A chat request that carries a fresh, valid session. */
export const chat = (body?: CallOptions['body'], options: CallOptions = {}) =>
  call(options.path ?? CHAT, { token: mintToken(), body, ...options });

export const user = (content: string): Message => ({ role: 'user', content });
export const assistant = (content: string): Message => ({ role: 'assistant', content });
/** `messages` is whatever a test wants to send, the malformed included. */
export const chatBody = (messages: unknown[], extra: Record<string, unknown> = {}) =>
  JSON.stringify({ conversation: CONVERSATION_KEY, messages, ...extra });

/** A first message, well formed. */
export const hello = chatBody([user('Merhaba')]);

/** The challenge a visitor solved, as the site hands it over. */
export const CHALLENGE = 'suite-solved-challenge';

export interface SessionOptions extends CallOptions {
  locale?: string;
  /** The session endpoint under another address, with a query string say. */
  at?: string;
}

/**
 * One request to the session endpoint, carrying a solved challenge, while
 * siteverify does what `turnstile` says. Before and after it siteverify is
 * not answered at all.
 */
export async function openSession(turnstile: Turnstile, options: SessionOptions = {}): Promise<Called> {
  const { locale, at = SESSION, ...request } = options;
  const body = JSON.stringify({ turnstileToken: CHALLENGE, ...(locale ? { locale } : {}) });
  upstream.turnstile = turnstile;
  try {
    return await call(at, { body, ...request });
  } finally {
    upstream.turnstile = null;
  }
}

/** `request`, run while the site's own address is answered here as well. */
export async function onTheSiteItself<T>(request: () => Promise<T>): Promise<T> {
  upstream.siteItself = true;
  try {
    return await request();
  } finally {
    upstream.siteItself = false;
  }
}

// ── Scheduled runs ───────────────────────────────────────────────────────────

/**
 * One scheduled run of the worker, as Cloudflare starts it: the handler is
 * called with a controller for `cron` at `scheduledTime`, and with the
 * bindings in use or the ones given, while this file answers what the worker
 * calls. It is called with the two arguments it takes.
 */
export async function scheduled(cron: string, scheduledTime: number, given: Env = bindings): Promise<void> {
  const controller = createScheduledController({ cron, scheduledTime });
  const outbound = vi.spyOn(globalThis, 'fetch').mockImplementation(answerOutbound);
  try {
    await worker.scheduled(controller, given);
  } finally {
    outbound.mockRestore();
  }
}

// ── Turns ────────────────────────────────────────────────────────────────────

/** The `event:` / `data:` blocks of a worker stream, in order. */
function parseEvents(text: string): { event: string; data: unknown }[] {
  return text
    .split('\n\n')
    .filter((block) => block.trim() !== '')
    .map((block) => ({
      event: block.match(/^event: (.*)$/m)?.[1] ?? '',
      data: JSON.parse(block.match(/^data: (.*)$/m)?.[1] ?? 'null') as unknown,
    }));
}

// Every question is asked once: the chain keys a block by the conversation it
// closes, and the fake answers one question one way.
let asked = 0;
export const ask = (text: string) => `${text} #${++asked}`;

export interface TurnOptions {
  locale?: string;
  origin?: string;
  extra?: Record<string, unknown>;
  /** The worker called with other bindings, for this one turn. */
  bindings?: Env;
  /** Headers of the request, and what Cloudflare's network attached to it, for this one turn. */
  headers?: Record<string, string>;
  cf?: Record<string, unknown>;
}

/** One chat request with a valid session, its stream taken apart. */
export async function turn(
  messages: unknown[],
  { locale, origin, extra = {}, bindings, headers, cf }: TurnOptions = {},
): Promise<Turn> {
  const carried = { origin, bindings, headers, cf };
  const r = await chat(chatBody(messages, { ...(locale ? { locale } : {}), ...extra }), carried);
  const events = header(r, 'content-type').startsWith('text/event-stream') ? parseEvents(r.text) : [];
  const deltas = events.filter((e) => e.event === 'delta').map((e) => (e.data as { text: string }).text);
  return {
    ...r,
    names: events.map((e) => e.event).join(),
    deltas,
    answer: deltas.join(''),
    done: events.find((e) => e.event === 'done')?.data as Turn['done'],
    failure: events.find((e) => e.event === 'error')?.data as Turn['failure'],
    stopped: events.find((e) => e.event === 'incomplete')?.data as Turn['stopped'],
  };
}

/** A turn that was answered: deltas, then `done`, then nothing. */
export const ANSWERED = /^(delta,)+done$/;
export const seen = (r: Turn) =>
  `status ${r.status}, events ${r.names || '(none)'} ${r.json ? r.text.slice(0, 120) : ''}`;

// ── Time limits ──────────────────────────────────────────────────────────────

/**
 * The time limits the worker asks for while `request` runs. Every
 * AbortSignal.timeout hands back a limit of 20 ms and the length that was
 * asked for is kept, so a test can say what a limit is without waiting it out.
 */
export async function withShortLimits<T>(
  request: () => Promise<T>,
): Promise<{ answer: T; limits: number[] }> {
  const native = AbortSignal.timeout.bind(AbortSignal);
  const limits: number[] = [];
  const watch = vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms: number) => {
    limits.push(ms);
    return native(20);
  });
  try {
    return { answer: await request(), limits };
  } finally {
    watch.mockRestore();
  }
}

// ── Assertion helpers ────────────────────────────────────────────────────────
// The suite's own, and they throw: a failure reads as the stage's own sentence
// ("status is 200, expected 204"). `expect` here is not Vitest's.

export function expect(cond: unknown, detail: string): asserts cond {
  if (!cond) throw new Error(detail);
}

export function same(actual: unknown, expected: unknown, label: string): void {
  expect(actual === expected, `${label} is ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
}

export const header = (r: Called, name: string) => r.headers.get(name) || '';
export const allowOrigin = (r: Called) => header(r, 'access-control-allow-origin');

/** The error envelope: `{ error: { type, message, details? }, status }`. */
export function refused(r: Called, status: number, type: string): asserts r is Called & { json: Envelope } {
  same(r.status, status, 'status');
  const contentType = header(r, 'content-type');
  expect(contentType.startsWith('application/json'), `Content-Type ${contentType}`);
  expect(r.json !== null, 'body is not JSON');
  same(r.json.error?.type, type, 'error.type');
  same(r.json.status, status, 'status in the body');
  const text = r.json.error.message;
  expect(text.length > 0, 'error.message is empty');
}

// The two languages are told apart by their letters, not by their wording, so
// a copy edit in src/translations.ts does not break the suite.
export function turkish(text: string): void {
  expect(/[çğıöşüÇĞİÖŞÜ]/.test(text), `not Turkish: ${text}`);
}

export function english(text: string): void {
  expect(/^[\x20-\x7e]+$/.test(text), `not English: ${text}`);
}

export const message = (r: Called) => r.json?.error?.message ?? '';
export const fields = (r: Called) => (r.json?.error?.details ?? []).map((d) => d.field).join();
