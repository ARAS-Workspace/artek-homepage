// SPDX-License-Identifier: AGPL-3.0-or-later
/*
 * Copyright (C) 2026 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of ARTEK Homepage.
 *
 * ARTEK Homepage is free software: you can redistribute it and/or modify it
 * under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at your
 * option) any later version. See <https://www.gnu.org/licenses/>.
 */

import type { RuleFn } from '@tools/agentic-data-builder/lib/types.js';

/**
 * The site's notification hands the props it is given straight to Carbon's,
 * so its text is the one the builder writes for that component.
 */
export const InlineNotificationWrapper: RuleFn = (props, node, context) => {
  const carbon = context.ruleOf('InlineNotification');
  if (!carbon) throw new Error('InlineNotificationWrapper: the builder holds no rule for InlineNotification');
  return carbon(props, node, context);
};
