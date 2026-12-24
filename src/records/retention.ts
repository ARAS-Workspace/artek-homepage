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
 * How long the record keeps a turn.
 *
 * Every turn stays in conversation_logs for ninety days from when it was
 * written (`created_at`), and the first daily run after that deletes it (the
 * worker's scheduled handler, on CONFIG.records.retentionCron). Each row goes
 * by its own age. A conversation loses its oldest turns first and can still be
 * continued from its last turn on record, because a history is verified
 * against the row of its last turn alone. Once that row has gone too, the
 * history no longer anchors: it is refused as one the worker cannot vouch for,
 * and the visitor starts a new conversation.
 *
 * The query uses the index on created_at. The schema is not changed.
 */

import { CONFIG } from '../config';
import type { Env } from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The time before which a turn is deleted, for a run at `now` (epoch
 * milliseconds). A turn written exactly ninety days before is kept.
 * @example const cutoff = expiryCutoff(controller.scheduledTime);
 */
export function expiryCutoff(now: number): number {
	return now - CONFIG.records.keepDays * DAY_MS;
}

/**
 * Delete the turns written before the cutoff; returns how many there were.
 * @example const deleted = await deleteExpiredTurns(env, controller.scheduledTime);
 */
export async function deleteExpiredTurns(env: Env, now: number): Promise<number> {
	const result = await env.AI_LOGS_DB.prepare('DELETE FROM conversation_logs WHERE created_at < ?')
		.bind(expiryCutoff(now))
		.run();
	return result.meta.changes;
}
