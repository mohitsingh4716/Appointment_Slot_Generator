import { Router } from 'express';

export const createAppointmentRouter = (controller) => {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({
      data: {
        status: 'ok',
        uptimeSeconds: Math.round(process.uptime())
      }
    });
  });

  router.get('/schedule', controller.getSchedule);
  router.get('/availability', controller.getAvailability);
  router.get('/bookings', controller.listBookings);
  router.post('/bookings', controller.createBooking);
  router.delete('/bookings/:id', controller.cancelBooking);

  return router;
};
