import type { Slot, SlotStatus } from '../../types';

interface SlotButtonProps {
  slot: Slot;
  isSelected: boolean;
  onSelect: (slot: Slot) => void;
}

const STATUS_NOTE: Record<SlotStatus, string> = {
  available: 'Available',
  booked: 'Booked',
  lunch: 'Lunch break',
  past: 'Past'
};

export const SlotButton = ({ slot, isSelected, onSelect }: SlotButtonProps) => {
  const classes = [
    'slot',
    `slot--${slot.status}`,
    isSelected ? 'slot--selected' : ''
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={classes}
      onClick={() => onSelect(slot)}
      disabled={!slot.bookable}
      aria-pressed={isSelected}
      aria-label={`${slot.label}, ${STATUS_NOTE[slot.status]}`}
    >
      <span className="slot__time">{slot.startTime}</span>
      <span className="slot__range">{slot.label}</span>
      <span className="slot__status">{STATUS_NOTE[slot.status]}</span>
    </button>
  );
};
