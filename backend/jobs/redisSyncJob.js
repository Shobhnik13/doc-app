import { redis, keys } from '../redis/client.js';
import * as doctorRepository from '../repositories/doctorRepository.js';
import { releaseDoctorFlow } from '../services/doctorService.js';

// Periodic DB → Redis reconciliation. The event bus handles syncs instantly;
// this job is the safety net that repairs drift (missed events, evicted keys,
// manual DB edits). Conservative rule: a doctor marked busy in Redis is never
// touched — live booking state wins, and the DB catches up via direct sync.
async function reconcileDoctors() {
  const rows = await doctorRepository.findAll();

  for (const doctor of rows) {
    const liveStatus = await redis.hget(keys.doctor(doctor.id), 'status');

    if (!liveStatus) {
      // hash missing entirely — rebuild it from the DB row
      await redis.hset(keys.doctor(doctor.id), { region: doctor.region, status: doctor.status });
      if (doctor.status === 'available') await releaseDoctorFlow(doctor.id, doctor.region);
      continue;
    }

    if (liveStatus === 'available') {
      // make sure an available doctor is actually bookable (no-op if already in
      // the pool; drains the queue if users were left waiting)
      await releaseDoctorFlow(doctor.id, doctor.region);
    } else {
      // busy doctors must never sit in the available pool
      await redis.srem(keys.available(doctor.region), doctor.id);
    }
  }
}

export function startRedisSyncJob(intervalMs = Number(process.env.REDIS_SYNC_INTERVAL_MS) || 30000) {
  const tick = () =>
    reconcileDoctors().catch((err) => console.error('[sync-job]', err.message));

  tick();
  const timer = setInterval(tick, intervalMs);
  console.log(`[sync-job] reconciling db → redis every ${intervalMs / 1000}s`);
  return timer;
}
