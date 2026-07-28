import { Badge } from '../../components/ui/Badge';
import type { DayAvailability } from '../../types';
import { formatTimeRange } from '../../utils/date';

interface ScheduleSummaryProps {
  availability: DayAvailability;
}

export const ScheduleSummary = ({ availability }: ScheduleSummaryProps) => (
  <dl className="summary">
    <div className="summary__item">
      <dt>Working hours</dt>
      <dd>{formatTimeRange(availability.workingHours.start, availability.workingHours.end)}</dd>
    </div>
    <div className="summary__item">
      <dt>Lunch break</dt>
      <dd>{formatTimeRange(availability.lunchBreak.start, availability.lunchBreak.end)}</dd>
    </div>
    <div className="summary__item">
      <dt>Slot length</dt>
      <dd>{availability.slotDurationMinutes} minutes</dd>
    </div>
    <div className="summary__item">
      <dt>Timezone</dt>
      <dd>{availability.timezone}</dd>
    </div>
    <div className="summary__item summary__item--wide">
      <dt>Breakdown</dt>
      <dd className="summary__badges">
        <Badge tone="success">{availability.totals.available} available</Badge>
        <Badge tone="danger">{availability.totals.booked} booked</Badge>
        <Badge tone="warning">{availability.totals.lunch} lunch</Badge>
        <Badge tone="muted">{availability.totals.past} past</Badge>
      </dd>
    </div>
  </dl>
);
