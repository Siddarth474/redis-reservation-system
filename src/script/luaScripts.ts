import { OrderStatus } from "../../generated/prisma/enums";

//  KEYS[1] = stock key
//  KEYS[2] = reservation key
//  KEYS[3] = user reservation key

//  ARGV[1] = reservationId
//  ARGV[2] = userId
//  ARGV[3] = itemId
//  ARGV[4] = ttl (seconds)
export const RESERVE_LUA = `
local stock = redis.call("GET", KEYS[1])

if not stock or tonumber(stock) <= 0 then
  return -1
end

local existing = redis.call("GET", KEYS[3])
if existing then
  return -2
end

redis.call("DECR", KEYS[1])
redis.call("SADD", "reservations:active", ARGV[1])

local countKey = "reserved_count:" .. ARGV[3]
redis.call("INCR", countKey)

local reservation = cjson.encode({
  reservationId = ARGV[1],
  userId = ARGV[2],
  itemId = ARGV[3],
  status = "${OrderStatus.RESERVED}"
})

redis.call("SET", KEYS[2], reservation, "EX", ARGV[4])
redis.call("SET", KEYS[3], ARGV[1], "EX", ARGV[4])

return 1
`; 


// KEYS[1] = reservation key
// KEYS[2] = stock key
// KEYS[3] = user reservation key
export const CLEANUP_LUA = `
local data = redis.call("GET", KEYS[1])

if not data then 
  return 0
end

local reservation = cjson.decode(data)

if reservation.status ~= "${OrderStatus.RESERVED}" then
  return 0
end

redis.call("INCR", KEYS[2])

redis.call("SREM", "reservations:active", reservation.reservationId)

local countKey = "reserved_count:" .. reservation.itemId
redis.call("DECR", countKey)

redis.call("DEL", KEYS[1])
redis.call("DEL", KEYS[3])

return 1
`;


// KEYS[1] = reservation key
// KEYS[2] = user reservation key
// ARGV[1] = userId
// ARGV[2] = itemId
export const CONFIRM_LUA = `
local data = redis.call("GET", KEYS[1])

if not data then
  return -1
end

local reservation = cjson.decode(data);

if reservation.userId ~= ARGV[1] or reservation.itemId ~= ARGV[2] then
  return -2
end

if reservation.status == "${OrderStatus.CONFIRMED}" then
  return -3
end

reservation.status = "${OrderStatus.CONFIRMED}"

redis.call("SET", KEYS[1], cjson.encode(reservation))

redis.call("SREM", "reservations:active", reservation.reservationId)

local countKey = "reserved_count:" .. reservation.itemId
redis.call("DECR", countKey)

redis.call("DEL", KEYS[2])

return 1
`;