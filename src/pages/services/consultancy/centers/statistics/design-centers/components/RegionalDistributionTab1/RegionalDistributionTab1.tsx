import { ChoroplethChart } from '../../../_shared/components/ChoroplethChart';
import { getRegionalDistributionData } from '../../../_shared/utils/statisticsDataFetcher';

const RegionalDistributionTab1 = () => {
  return (
    <ChoroplethChart data={() => getRegionalDistributionData('design-centers')} options={{}} />
  );
};

export default RegionalDistributionTab1;
