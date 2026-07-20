import { EventEmitter } from 'node:events';

// In-process event bus. Doctor status toggles emit 'doctor:status-changed'
// here, and the listener (in doctorService) syncs Redis + auto-assigns queued
// requests. Swap for Redis pub/sub if the API ever runs on multiple instances.
export const bus = new EventEmitter();
