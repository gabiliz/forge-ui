import { Sparkline } from '@gabiliz/forge-charts';

const visits = [820, 932, 901, 934, 1290, 1330, 1120, 1180, 1250, 1410];

export default function SparklineBasic() {
  return (
    <span>
      Visits <Sparkline label="Visits, last 10 days" values={visits} showLast />{' '}
      <strong>1410</strong> today
    </span>
  );
}
