import { pgTable, serial, text, uuid, timestamp, integer } from 'drizzle-orm/pg-core';

export const doctors = pgTable('doctors', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  region: text('region').notNull(),
  status: text('status').notNull().default('available'), // 'available' | 'busy'
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const bookings = pgTable('bookings', {
  id: uuid('id').primaryKey(), // the requestId handed back to the client
  userId: text('user_id').notNull(),
  region: text('region').notNull(),
  doctorId: integer('doctor_id').references(() => doctors.id),
  status: text('status').notNull().default('queued'), // 'queued' | 'assigned'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  assignedAt: timestamp('assigned_at'),
});
