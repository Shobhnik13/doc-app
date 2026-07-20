-- Atomically assign an available doctor to a booking request, or queue the request.
-- Runs as a single Redis script so concurrent requests can never double-assign a doctor.
--
-- KEYS[1] = region:{region}:available   (SET of available doctor ids)
-- KEYS[2] = region:{region}:queue       (LIST, FIFO of waiting requestIds)
-- KEYS[3] = booking:{requestId}         (HASH for this booking)
-- ARGV[1] = requestId
-- ARGV[2] = userId
-- ARGV[3] = region
-- ARGV[4] = timestamp (ms)
--
-- NOTE: builds doctor:{id} keys dynamically, which requires a non-clustered Redis.

local doctorId = redis.call('SPOP', KEYS[1])

if doctorId then
  redis.call('HSET', 'doctor:' .. doctorId, 'status', 'busy')
  redis.call('HSET', KEYS[3],
    'userId', ARGV[2], 'region', ARGV[3], 'status', 'assigned',
    'doctorId', doctorId, 'createdAt', ARGV[4], 'assignedAt', ARGV[4])
  redis.call('EXPIRE', KEYS[3], 86400)
  return { 'assigned', doctorId }
end

local position = redis.call('RPUSH', KEYS[2], ARGV[1])
redis.call('HSET', KEYS[3],
  'userId', ARGV[2], 'region', ARGV[3], 'status', 'queued', 'createdAt', ARGV[4])
redis.call('EXPIRE', KEYS[3], 86400)
return { 'queued', position }
