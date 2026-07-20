-- A doctor becomes available: hand them straight to the longest-waiting queued
-- request if one exists (doctor stays busy), otherwise return them to the pool.
--
-- KEYS[1] = region:{region}:available
-- KEYS[2] = region:{region}:queue
-- KEYS[3] = doctor:{doctorId}
-- ARGV[1] = doctorId
-- ARGV[2] = timestamp (ms)

-- no-op if the doctor is already sitting in the available pool
if redis.call('SISMEMBER', KEYS[1], ARGV[1]) == 1 then
  return { 'noop' }
end

local requestId = redis.call('LPOP', KEYS[2])

if requestId then
  redis.call('HSET', KEYS[3], 'status', 'busy')
  redis.call('HSET', 'booking:' .. requestId,
    'status', 'assigned', 'doctorId', ARGV[1], 'assignedAt', ARGV[2])
  redis.call('EXPIRE', 'booking:' .. requestId, 86400)
  return { 'assigned', requestId }
end

redis.call('SADD', KEYS[1], ARGV[1])
redis.call('HSET', KEYS[3], 'status', 'available')
return { 'available' }
