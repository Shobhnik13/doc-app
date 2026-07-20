-- Manually mark a doctor busy (take them out of the available pool).
--
-- KEYS[1] = region:{region}:available
-- KEYS[2] = doctor:{doctorId}
-- ARGV[1] = doctorId

redis.call('SREM', KEYS[1], ARGV[1])
redis.call('HSET', KEYS[2], 'status', 'busy')
return 'ok'
