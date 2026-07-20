// Fire-and-forget Postgres sync: the request already succeeded in Redis (the
// live state), so the DB write runs in the background and must never fail the
// response — errors are logged and the warm-up rebuild reconciles from Redis.
export const syncToDb = (promise) =>
  promise.catch((err) => console.error('[db-sync]', err.message));
