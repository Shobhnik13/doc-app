import { redis, keys } from '../redis/client.js';
import * as doctorRepository from '../repositories/doctorRepository.js';
import * as bookingRepository from '../repositories/bookingRepository.js';

// Rebuild Redis matchmaking state from Postgres (the source of truth) when
// Redis is empty — first boot or after a flush. Guarded by a marker key so a
// restart never clobbers live in-flight state (Redis is ahead of PG by design).
export async function warmRedis() {
  const acquired = await redis.set(keys.warmMarker, Date.now(), 'NX');
  if (!acquired) {
    console.log('[warm] redis already initialized, skipping');
    return;
  }

  const doctors = await doctorRepository.findAll();
  // includes 'pending' bookings — accepted but never matchmade (crash window)
  const queued = await bookingRepository.findWaitingOrdered();

  const pipeline = redis.pipeline();

  for (const doctor of doctors) {
    pipeline.hset(keys.doctor(doctor.id), { region: doctor.region, status: doctor.status });
    if (doctor.status === 'available') {
      pipeline.sadd(keys.available(doctor.region), doctor.id);
    }
  }

  for (const booking of queued) {
    pipeline.rpush(keys.queue(booking.region), booking.id);
    pipeline.hset(keys.booking(booking.id), {
      userId: booking.userId,
      region: booking.region,
      status: 'queued',
      createdAt: booking.createdAt.getTime(),
    });
    pipeline.expire(keys.booking(booking.id), 86400);
  }

  await pipeline.exec();
  console.log(`[warm] loaded ${doctors.length} doctors, re-queued ${queued.length} bookings`);
}
