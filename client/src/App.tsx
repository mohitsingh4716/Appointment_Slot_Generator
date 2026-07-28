import { AppErrorFallback } from './components/AppErrorFallback';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Alert } from './components/ui/Alert';
import { Button } from './components/ui/Button';
import { Spinner } from './components/ui/Spinner';
import { SchedulerPage } from './features/availability/SchedulerPage';
import { useScheduleInfo } from './features/availability/useScheduleInfo';

export const App = () => {
  const schedule = useScheduleInfo();

  return (
    <div className="app">
      <header className="app__header">
        <div>
          <p className="app__eyebrow">Availability engine</p>
          <h1 className="app__title">Appointment Slot Generator</h1>
        </div>
        <p className="app__subtitle">
          Slots, exclusions and conflicts are resolved entirely on the server.
        </p>
      </header>

      <main className="app__main">
        {schedule.isLoading ? <Spinner label="Connecting to the availability service" /> : null}

        {schedule.error ? (
          <Alert tone="danger" title={schedule.error.message}>
            <Button variant="secondary" size="sm" onClick={schedule.reload}>
              Retry
            </Button>
          </Alert>
        ) : null}

        {schedule.data ? (
          <ErrorBoundary
            resetKey={schedule.data.today}
            fallback={(error, reset) => <AppErrorFallback error={error} onRetry={reset} />}
          >
            <SchedulerPage schedule={schedule.data} />
          </ErrorBoundary>
        ) : null}
      </main>

      <footer className="app__footer">
        <span>Working hours 09:00-18:00</span>
        <span>Lunch 13:00-14:00</span>
        <span>{schedule.data?.timezone ?? 'Asia/Kolkata'}</span>
      </footer>
    </div>
  );
};
