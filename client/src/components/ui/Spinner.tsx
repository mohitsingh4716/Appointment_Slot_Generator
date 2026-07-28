interface SpinnerProps {
  label?: string;
}

export const Spinner = ({ label = 'Loading' }: SpinnerProps) => (
  <div className="spinner" role="status" aria-live="polite">
    <span className="spinner__ring" aria-hidden="true" />
    <span className="spinner__label">{label}</span>
  </div>
);
