import { eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { doctors } from '../db/schema.js';

export function findById(id) {
  return db.select().from(doctors).where(eq(doctors.id, id)).then((rows) => rows[0] ?? null);
}

export function findAll(region) {
  return region
    ? db.select().from(doctors).where(eq(doctors.region, region))
    : db.select().from(doctors);
}

export function updateStatus(id, status, at) {
  return db.update(doctors).set({ status, updatedAt: at }).where(eq(doctors.id, id));
}

export function insertMany(rows) {
  return db.insert(doctors).values(rows).returning();
}

export function deleteAll() {
  return db.delete(doctors);
}
