import type { ReactNode } from 'react';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

interface AlertProps {
  tone?: AlertTone;
  title: ReactNode;
  children?: ReactNode;
  onDismiss?: () => void;
}

const TONE_ROLE: Record<AlertTone, 'status' | 'alert'> = {
  info: 'status',
  success: 'status',
  warning: 'alert',
  danger: 'alert'
};

export const Alert = ({ tone = 'info', title, children, onDismiss }: AlertProps) => (
  <div className={`alert alert--${tone}`} role={TONE_ROLE[tone]}>
    <div className="alert__content">
      <p className="alert__title">{title}</p>
      {children ? <div className="alert__body">{children}</div> : null}
    </div>
    {onDismiss ? (
      <button type="button" className="alert__dismiss" onClick={onDismiss} aria-label="Dismiss">
        &times;
      </button>
    ) : null}
  </div>
);
