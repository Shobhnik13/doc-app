import { randomUUID } from 'node:crypto';
import { redis, keys } from '../redis/client.js';
import { bus } from '../utils/eventBus.js';
import { syncToDb } from '../utils/syncToDb.js';
import * as bookingRepository from '../repositories/bookingRepository.js';
import * as doctorRepository from '../repositories/doctorRepository.js';

// DB-first booking: the request is durably recorded in Postgres BEFORE any
// matchmaking, then a 'booking:requested' event runs the atomic Redis
// assign-or-queue in the background. Clients learn the outcome by polling
// GET /bookings/:requestId.
export async function createBooking({ userId, region }) {
  const requestId = randomUUID();

  await bookingRepository.insertPending({
    id: requestId,
    userId,
    region,
    createdAt: new Date(),
  });

  bus.emit('booking:requested', { requestId, userId, region });

  return { requestId, status: 'pending' };
}

// The matchmaking event: one atomic Redis script decides assign-vs-queue,
// then the outcome is mirrored back to Postgres.
bus.on('booking:requested', async ({ requestId, userId, region }) => {
  try {
    const now = Date.now();
    const [status, extra] = await redis.bookDoctor(
      keys.available(region),
      keys.queue(region),
      keys.booking(requestId),
      requestId,
      userId,
      region,
      now,
    );

    if (status === 'assigned') {
      const doctorId = Number(extra);
      const assignedAt = new Date(now);
      syncToDb(
        bookingRepository
          .markAssigned({ id: requestId, doctorId, assignedAt })
          .then(() => doctorRepository.updateStatus(doctorId, 'busy', assignedAt)),
      );
    } else {
      syncToDb(bookingRepository.markQueued(requestId));
    }
  } catch (err) {
    // booking stays 'pending' in postgres; warmRedis re-queues it on reboot
    console.error('[booking-event]', err.message);
  }
});

// Clients poll this until the status settles. Redis first; falls back to
// Postgres if the hash doesn't exist yet (matchmaking still pending) or expired.
export async function getBooking(requestId) {
  const data = await redis.hgetall(keys.booking(requestId));
  if (Object.keys(data).length > 0) {
    return {
      requestId,
      userId: data.userId,
      region: data.region,
      status: data.status,
      doctorId: data.doctorId ? Number(data.doctorId) : null,
    };
  }

  const row = await bookingRepository.findById(requestId);
  if (!row) return null;
  return {
    requestId,
    userId: row.userId,
    region: row.region,
    status: row.status,
    doctorId: row.doctorId,
  };
}
