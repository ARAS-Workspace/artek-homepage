import { ProvinceMap } from '../../../../_shared/components/ProvinceMap';
import { byProvince } from '../../../_shared/data';

const COUNTS = byProvince('design');

const RegionalDistributionTab1 = () => <ProvinceMap counts={COUNTS} />;

export default RegionalDistributionTab1;
