// Resets Postgres with sample doctors and clears the Redis matchmaking state so
// the next server boot re-warms from a clean source of truth.
// DESTRUCTIVE: wipes doctors, bookings, and all region:/doctor:/booking: keys.
import { redis, keys } from '../redis/client.js';
import { pool } from '../db/client.js';
import * as doctorRepository from '../repositories/doctorRepository.js';
import * as bookingRepository from '../repositories/bookingRepository.js';

const SAMPLE_DOCTORS = [
  { name: 'Dr. Mehta', region: 'del' },
  { name: 'Dr. Kapoor', region: 'del' },
  { name: 'Dr. Rao', region: 'blr' },
];

await bookingRepository.deleteAll();
await doctorRepository.deleteAll();
const inserted = await doctorRepository.insertMany(SAMPLE_DOCTORS);
console.log(`[seed] inserted ${inserted.length} doctors:`);
for (const d of inserted) console.log(`  #${d.id} ${d.name} (${d.region})`);

const patterns = ['region:*', 'doctor:*', 'booking:*'];
const stale = (await Promise.all(patterns.map((p) => redis.keys(p)))).flat();
stale.push(keys.warmMarker);
await redis.del(...stale);
console.log(`[seed] cleared ${stale.length} redis keys — start the server to warm redis`);

redis.disconnect();
await pool.end();
