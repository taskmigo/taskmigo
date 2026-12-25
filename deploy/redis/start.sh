#!/bin/sh
# Runs one Redis topology in one container, for tests and Kind only. Every process has its own port, starting at
# REDIS_BASE_PORT, and announces REDIS_ANNOUNCE_IP, so clients can reach each process that discovery returns.
#
#   standalone  one server
#   sentinel    a primary, a replica and three Sentinels that watch the master "taskmigo"
set -eu

mode=${REDIS_MODE:-standalone}
base=${REDIS_BASE_PORT:-6379}
ip=${REDIS_ANNOUNCE_IP:-127.0.0.1}
admin=$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')

# Each component may only use its own keys and the commands it needs. See docs/runbooks/redis.md.
server() {
  port=$1
  mkdir -p "/tmp/redis-$port"
  shift
  cat > "/tmp/redis-$port/redis.conf" <<CONF
port $port
dir /tmp/redis-$port
save ""
maxmemory-policy noeviction
masteruser admin
masterauth $admin
user default off
user admin on >$admin ~* &* +@all
user web on >$REDIS_WEB_PASSWORD ~taskmigo:web:* +@connection +eval +evalsha +get +set +pexpire +delex
user client on >$REDIS_CLIENT_PASSWORD ~taskmigo:client:* +@connection +set +get +del +eval +hset +hget +hgetall +expire
$(printf '%s\n' "$@")
CONF
  redis-server "/tmp/redis-$port/redis.conf" &
}

cli() { redis-cli --no-auth-warning --user admin --pass "$admin" "$@"; }

ready() {
  until [ "$(cli -p "$1" ping 2>/dev/null)" = PONG ]; do sleep 0.1; done
}

# A primary can only be replaced by a replica that has finished its first synchronization.
replicated() {
  until cli -p "$1" info replication | grep -q 'state=online'; do sleep 0.1; done
}

case $mode in
  standalone)
    server "$base"
    ready "$base"
    ;;
  sentinel)
    # By default a primary waits five seconds for more replicas before the first synchronization.
    server "$base" "replica-announce-ip $ip" "repl-diskless-sync-delay 0"
    server $((base + 1)) "replica-announce-ip $ip" "replicaof $ip $base"
    ready "$base"
    for offset in 2 3 4; do
      port=$((base + offset))
      mkdir -p "/tmp/sentinel-$port"
      cat > "/tmp/sentinel-$port/sentinel.conf" <<CONF
port $port
dir /tmp/sentinel-$port
sentinel announce-ip $ip
sentinel monitor taskmigo $ip $base 2
sentinel auth-user taskmigo admin
sentinel auth-pass taskmigo $admin
sentinel down-after-milliseconds taskmigo 1000
sentinel failover-timeout taskmigo 5000
user default off
user sentinel on >$REDIS_SENTINEL_PASSWORD allchannels +@connection +subscribe +psubscribe +sentinel|get-master-addr-by-name +sentinel|sentinels +sentinel|replicas +sentinel|master +sentinel|masters
user admin on >$admin ~* &* +@all
sentinel sentinel-user admin
sentinel sentinel-pass $admin
CONF
      redis-server "/tmp/sentinel-$port/sentinel.conf" --sentinel &
    done
    # A failover needs Sentinels that know the replica and each other.
    for offset in 2 3 4; do
      until cli -p $((base + offset)) sentinel master taskmigo 2>/dev/null | tr '\n' ' ' |
        grep -q 'num-slaves 1 num-other-sentinels 2'; do sleep 0.1; done
    done
    replicated "$base"
    ;;
esac

# Stop with the container instead of waiting to be killed.
trap 'exit 0' TERM
touch /tmp/ready
echo "Redis topology $mode is ready"
wait
