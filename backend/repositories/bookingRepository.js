import { asc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/client.js';
import { bookings } from '../db/schema.js';

export function findById(id) {
  return db.select().from(bookings).where(eq(bookings.id, id)).then((rows) => rows[0] ?? null);
}

// Durable intake: every booking request is recorded in the source of truth
// BEFORE any matchmaking happens.
export function insertPending({ id, userId, region, createdAt }) {
  return db
    .insert(bookings)
    .values({ id, userId, region, status: 'pending', createdAt })
    .onConflictDoNothing();
}

// Matchmaking found no free doctor — the request is now waiting in the queue.
export function markQueued(id) {
  return db.update(bookings).set({ status: 'queued' }).where(eq(bookings.id, id));
}

export function markAssigned({ id, doctorId, assignedAt }) {
  return db
    .update(bookings)
    .set({ status: 'assigned', doctorId, assignedAt })
    .where(eq(bookings.id, id));
}

// pending = accepted but matchmaking hasn't run yet (crash window);
// queued = confirmed waiting. Both must be re-queued on a redis rebuild.
export function findWaitingOrdered() {
  return db
    .select()
    .from(bookings)
    .where(inArray(bookings.status, ['pending', 'queued']))
    .orderBy(asc(bookings.createdAt));
}

export function deleteAll() {
  return db.delete(bookings);
}
