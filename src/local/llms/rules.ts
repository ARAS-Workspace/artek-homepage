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

/**
 * What the llms texts of this site say where a page draws one of the site's
 * own components: component tag → rule. The generator reads this table
 * (npm run generate-llms, tools/agentic-data-builder/lib/generate.js), the
 * application does not. Each rule stands under lib/, in the file its tag
 * names, and what rules share stands under lib/_shared. The components every
 * site has carry their rules in the generator itself.
 *
 * A rule for one more component of the site: a file lib/<Tag>.ts that exports
 * the rule under the name of the tag, and a line for it in the table below. A
 * rule is a function of the tag's props, its node and the context of the page
 * (RuleFn, tools/agentic-data-builder/lib/types.js). A sentence of its own it
 * writes once for each language (inLanguage, lib/_shared/language.ts).
 *
 * Node runs these files as they stand, with nothing built. A file is taken by
 * its path from the file that takes it, with its .ts ending, and a type by
 * `import type`. The short name @tools gives types alone.
 */

import type { RuleFn } from '@tools/agentic-data-builder/lib/types.js';

import { ArtekBilingualLogo } from './lib/ArtekBilingualLogo.ts';
import { TeamMember } from './lib/TeamMember.ts';
import { SimpleFaq } from './lib/SimpleFaq.ts';
import { InlineNotificationWrapper } from './lib/InlineNotificationWrapper.ts';
import { SurveyRD } from './lib/SurveyRD.ts';
import { SurveyDesign } from './lib/SurveyDesign.ts';
import { CentersStatistics } from './lib/CentersStatistics.ts';
import { CentersOverview } from './lib/CentersOverview.ts';
import { CentersComparison } from './lib/CentersComparison.ts';
import { LeadingCounts } from './lib/LeadingCounts.ts';
import { CentersDataTable } from './lib/CentersDataTable.ts';
import { SectoralDistributionTab1 } from './lib/SectoralDistributionTab1.ts';
import { SectoralDistributionTab2 } from './lib/SectoralDistributionTab2.ts';
import { RegionalDistributionTab1 } from './lib/RegionalDistributionTab1.ts';
import { RegionalDistributionTab2 } from './lib/RegionalDistributionTab2.ts';
import { TopicTrail } from './lib/TopicTrail.ts';
import { TopicFinder } from './lib/TopicFinder.ts';
import { RelatedTopics } from './lib/RelatedTopics.ts';
import { Cite } from './lib/Cite.ts';
import { Sources } from './lib/Sources.ts';
import { KeyFacts } from './lib/KeyFacts.ts';
import { Note } from './lib/Note.ts';
import { Provision } from './lib/Provision.ts';
import { Questions } from './lib/Questions.ts';
import { SectorCodes } from './lib/SectorCodes.ts';
import { FteCalculator } from './lib/FteCalculator.ts';
import { SupportStaffCalculator } from './lib/SupportStaffCalculator.ts';
import { TubitakShareCalculator } from './lib/TubitakShareCalculator.ts';
import { MarketplaceAdCalculator } from './lib/MarketplaceAdCalculator.ts';
import { TekmerCount } from './lib/TekmerCount.ts';
import { TekmerMap } from './lib/TekmerMap.ts';
import { TekmerProvinces } from './lib/TekmerProvinces.ts';
import { TekmerList } from './lib/TekmerList.ts';

export const rules: Record<string, RuleFn> = {
  ArtekBilingualLogo,
  TeamMember,
  SimpleFaq,
  InlineNotificationWrapper,
  SurveyRD,
  SurveyDesign,
  CentersStatistics,
  CentersOverview,
  CentersComparison,
  LeadingCounts,
  CentersDataTable,
  SectoralDistributionTab1,
  SectoralDistributionTab2,
  RegionalDistributionTab1,
  RegionalDistributionTab2,
  TopicTrail,
  TopicFinder,
  RelatedTopics,
  Cite,
  Sources,
  KeyFacts,
  Note,
  Provision,
  Questions,
  SectorCodes,
  FteCalculator,
  SupportStaffCalculator,
  TubitakShareCalculator,
  MarketplaceAdCalculator,
  TekmerCount,
  TekmerMap,
  TekmerProvinces,
  TekmerList,
};
