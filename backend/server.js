import { createApp, env } from './app.js';
import { scheduleConfig, logger } from './utils/timeUtils.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info('Appointment slot server started', {
    port: env.PORT,
    environment: env.NODE_ENV,
    timezone: scheduleConfig.timezone,
    allowedOrigins: env.CLIENT_ORIGINS
  });
});

const shutdown = (signal) => {
  logger.info('Shutting down', { signal });
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', {
    reason: reason instanceof Error ? reason.message : String(reason)
  });
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception', { message: error.message, stack: error.stack });
  shutdown('uncaughtException');
});
