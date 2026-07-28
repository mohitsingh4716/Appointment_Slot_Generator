import { EmptyState } from '../../components/ui/EmptyState';
import type { Slot } from '../../types';
import { SlotButton } from './SlotButton';

interface SlotGridProps {
  slots: Slot[];
  selectedSlotId: string | null;
  onSelect: (slot: Slot) => void;
}

export const SlotGrid = ({ slots, selectedSlotId, onSelect }: SlotGridProps) => {
  if (slots.length === 0) {
    return (
      <EmptyState
        title="No slots left for this date"
        description="Every remaining slot has passed, is booked, or falls inside the lunch break."
      />
    );
  }

  return (
    <ul className="slot-grid">
      {slots.map((slot) => (
        <li key={slot.id}>
          <SlotButton slot={slot} isSelected={slot.id === selectedSlotId} onSelect={onSelect} />
        </li>
      ))}
    </ul>
  );
};
