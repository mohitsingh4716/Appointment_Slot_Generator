import { Button } from './ui/Button';

interface AppErrorFallbackProps {
  error: Error;
  onRetry: () => void;
}

export const AppErrorFallback = ({ error, onRetry }: AppErrorFallbackProps) => (
  <div className="error-boundary" role="alert">
    <p className="error-boundary__eyebrow">Unexpected error</p>
    <h2 className="error-boundary__title">The scheduler could not be displayed</h2>
    <p className="error-boundary__message">{error.message}</p>
    <div className="error-boundary__actions">
      <Button onClick={onRetry}>Try again</Button>
      <Button variant="secondary" onClick={() => window.location.reload()}>
        Reload page
      </Button>
    </div>
  </div>
);
