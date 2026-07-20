import 'dotenv/config';
import { Redis } from 'ioredis';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const url = process.env.REDIS_URL;
if (!url) {
  throw new Error('REDIS_URL is not set — copy .env.example to .env and fill it in');
}

const scriptsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'scripts');
const lua = (name) => readFileSync(path.join(scriptsDir, name), 'utf8');

export const redis = new Redis(url, { maxRetriesPerRequest: 3 });

redis.on('error', (err) => console.error('[redis]', err.message));

redis.defineCommand('bookDoctor', { numberOfKeys: 3, lua: lua('bookDoctor.lua') });
redis.defineCommand('releaseDoctor', { numberOfKeys: 3, lua: lua('releaseDoctor.lua') });
redis.defineCommand('setBusy', { numberOfKeys: 2, lua: lua('setBusy.lua') });

export const keys = {
  available: (region) => `region:${region}:available`,
  queue: (region) => `region:${region}:queue`,
  doctor: (id) => `doctor:${id}`,
  booking: (id) => `booking:${id}`,
  warmMarker: 'warm:initialized',
};
