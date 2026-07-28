import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { DateTime } from 'luxon';

import {
  scheduleConfig,
  isAppError,
  AppError,
  NotFoundError,
  logger
} from './utils/timeUtils.js';
import { createInMemoryBookingRepository } from './data/bookings.js';
import { createAppointmentService } from './services/appointmentService.js';
import { createAppointmentController } from './controllers/appointmentController.js';
import { createAppointmentRouter } from './routes/appointmentRoutes.js';

// Environment variable validation
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CLIENT_ORIGINS: z
    .string()
    .default('http://localhost:5173')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    ),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120)
});

const parsedEnv = envSchema.safeParse(process.env);
if (!parsedEnv.success) {
  const issues = parsedEnv.error.issues
    .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration -> ${issues}`);
}

export const env = parsedEnv.data;

// Error & Not Found middleware
export const notFoundHandler = (request, _response, next) => {
  next(new NotFoundError(`Route ${request.method} ${request.originalUrl} does not exist`));
};

export const errorHandler = (error, request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  const normalized = isAppError(error)
    ? error
    : new AppError('Something went wrong while handling the request', 500, 'INTERNAL_ERROR');

  const logContext = {
    method: request.method,
    path: request.originalUrl,
    statusCode: normalized.statusCode,
    code: normalized.code
  };

  if (normalized.statusCode >= 500) {
    logger.error(error instanceof Error ? error.message : 'Unknown error', {
      ...logContext,
      stack: error instanceof Error ? error.stack : undefined
    });
  } else {
    logger.warn(normalized.message, logContext);
  }

  response.status(normalized.statusCode).json({
    error: {
      code: normalized.code,
      message: normalized.message,
      ...(normalized.details === undefined ? {} : { details: normalized.details }),
      ...(env.NODE_ENV === 'development' && normalized.statusCode >= 500 && error instanceof Error
        ? { stack: error.stack }
        : {})
    }
  });
};

// Express App Factory
export const createApp = (options = {}) => {
  const config = options.config ?? scheduleConfig;
  const clock = options.clock ?? (() => DateTime.now().setZone(config.timezone));
  const repository = options.repository ?? createInMemoryBookingRepository();

  const service = createAppointmentService({ repository, config, clock });
  const controller = createAppointmentController(service, config);

  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  
  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_ORIGINS,
      methods: ['GET', 'POST', 'DELETE'],
      maxAge: 600
    })
  );
  app.use(express.json({ limit: '16kb' }));
  
  app.use(
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      limit: env.RATE_LIMIT_MAX,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: {
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests, please retry shortly'
        }
      }
    })
  );

  app.use('/api', createAppointmentRouter(controller));
  
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
