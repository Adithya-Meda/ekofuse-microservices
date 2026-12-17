#!/bin/sh
set -eu

UPSTREAM="${API_UPSTREAM:-http://analyze-api:8080}"
if [ "$UPSTREAM" != "http://analyze-api:8080" ]; then
  sed "s|http://analyze-api:8080|${UPSTREAM}|g" /etc/nginx/conf.d/default.conf > /tmp/default.conf
  sed 's|/etc/nginx/conf.d/\*.conf|/tmp/default.conf|g' /etc/nginx/nginx.conf > /tmp/nginx.conf
  exec nginx -c /tmp/nginx.conf -g "daemon off;"
fi

exec nginx -g "daemon off;"
