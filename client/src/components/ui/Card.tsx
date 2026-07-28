import type { ReactNode } from 'react';

interface CardProps {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export const Card = ({ title, description, actions, children, className = '' }: CardProps) => (
  <section className={`card ${className}`.trim()}>
    {title || actions ? (
      <header className="card__header">
        <div className="card__heading">
          {title ? <h2 className="card__title">{title}</h2> : null}
          {description ? <p className="card__description">{description}</p> : null}
        </div>
        {actions ? <div className="card__actions">{actions}</div> : null}
      </header>
    ) : null}
    <div className="card__body">{children}</div>
  </section>
);
