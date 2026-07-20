import { REGIONS } from '../config.js';
import * as bookingService from '../services/bookingService.js';

// POST /bookings { userId, region } → 202 { requestId, status: "pending" };
// matchmaking runs async via the event bus, client polls GET /bookings/:requestId
export async function createBooking(req, res) {
  const { userId, region } = req.body ?? {};

  if (!userId || typeof userId !== 'string') {
    return res.status(400).json({ error: 'userId is required' });
  }
  if (!REGIONS.includes(region)) {
    return res.status(400).json({ error: `region must be one of: ${REGIONS.join(', ')}` });
  }

  const result = await bookingService.createBooking({ userId, region });
  res.status(202).json(result);
}

// GET /bookings/:requestId → poll booking status while queued
export async function getBooking(req, res) {
  const booking = await bookingService.getBooking(req.params.requestId);
  if (!booking) return res.status(404).json({ error: 'booking not found' });
  res.json(booking);
}
