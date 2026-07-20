import { redis, keys } from '../redis/client.js';
import { bus } from '../utils/eventBus.js';
import { syncToDb } from '../utils/syncToDb.js';
import * as doctorRepository from '../repositories/doctorRepository.js';
import * as bookingRepository from '../repositories/bookingRepository.js';

// Doctor toggles their status: Postgres (the source of truth) is written FIRST,
// then a 'doctor:status-changed' event triggers the Redis sync — and, if the
// doctor came online with users waiting, the auto-assignment.
export async function setDoctorStatus(doctorId, status) {
  const row = await doctorRepository.findById(doctorId);
  if (!row) return null;

  await doctorRepository.updateStatus(doctorId, status, new Date());
  bus.emit('doctor:status-changed', { doctorId, region: row.region, status });

  return { doctorId, region: row.region, status };
}

// Atomic release: hand the doctor to the oldest queued request, or return them
// to the available pool. When a queued request gets auto-assigned, mirror that
// assignment back to Postgres.
export async function releaseDoctorFlow(doctorId, region) {
  const now = Date.now();
  const [outcome, requestId] = await redis.releaseDoctor(
    keys.available(region),
    keys.queue(region),
    keys.doctor(doctorId),
    doctorId,
    now,
  );

  if (outcome === 'assigned') {
    const at = new Date(now);
    syncToDb(
      bookingRepository
        .markAssigned({ id: requestId, doctorId, assignedAt: at })
        .then(() => doctorRepository.updateStatus(doctorId, 'busy', at)),
    );
    console.log(`[assign] doctor ${doctorId} auto-assigned to queued request ${requestId}`);
  }

  return { outcome, requestId: requestId ?? null };
}

// The "doctor came online" event: sync Redis to the new status. Coming online
// drains the queue first (auto-assign); going busy removes them from the pool.
bus.on('doctor:status-changed', async ({ doctorId, region, status }) => {
  try {
    if (status === 'available') {
      await releaseDoctorFlow(doctorId, region);
    } else {
      await redis.setBusy(keys.available(region), keys.doctor(doctorId), doctorId);
    }
  } catch (err) {
    console.error('[doctor-event]', err.message);
  }
});

// Roster from Postgres, live status from Redis (debug/convenience endpoint).
export async function listDoctors(region) {
  const rows = await doctorRepository.findAll(region);
  if (rows.length === 0) return [];

  const pipeline = redis.pipeline();
  for (const row of rows) pipeline.hget(keys.doctor(row.id), 'status');
  const live = await pipeline.exec();

  return rows.map((row, i) => ({
    id: row.id,
    name: row.name,
    region: row.region,
    status: live[i][1] ?? row.status,
  }));
}
