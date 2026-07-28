import type { ReactNode } from 'react';

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}

export const Field = ({ id, label, hint, error, children }: FieldProps) => (
  <div className={`field ${error ? 'field--invalid' : ''}`.trim()}>
    <label className="field__label" htmlFor={id}>
      {label}
    </label>
    {children}
    {hint && !error ? (
      <p className="field__hint" id={`${id}-hint`}>
        {hint}
      </p>
    ) : null}
    {error ? (
      <p className="field__error" id={`${id}-error`} role="alert">
        {error}
      </p>
    ) : null}
  </div>
);
