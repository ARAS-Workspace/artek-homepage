// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';

import { ProvinceMap } from '../../../../_shared/components/ProvinceMap';
import { BY_PROVINCE } from '../../data';

/** The centres of each province on the map of the provinces. */
const TekmerMap: React.FC = () => <ProvinceMap counts={BY_PROVINCE} />;

export default TekmerMap;
