#!/bin/sh
set -eu
# Deliberately refuse to start as a normal production database deployment.
: "${RAILWAY_PUBLIC_DOMAIN:?Set the Railway service domain before deploying}"
export APP_ENV=production APP_DEBUG=false ITEACHER_DEMO=true
export APP_URL="https://$RAILWAY_PUBLIC_DOMAIN" SANCTUM_STATEFUL_DOMAINS="$RAILWAY_PUBLIC_DOMAIN"
export DB_CONNECTION=sqlite DB_DATABASE=/var/www/iteacher-demo/database.sqlite DB_FOREIGN_KEYS=true
export SESSION_DRIVER=database SESSION_LIFETIME=30 SESSION_SECURE_COOKIE=true SESSION_HTTP_ONLY=true SESSION_SAME_SITE=lax SESSION_DOMAIN=null
export CACHE_STORE=file QUEUE_CONNECTION=sync LOG_CHANNEL=stderr
unset DB_URL
if [ -z "${APP_KEY:-}" ]; then
    APP_KEY=$(php -r 'echo "base64:".base64_encode(random_bytes(32));')
    export APP_KEY
fi
runuser -u www-data -- touch "$DB_DATABASE"
runuser -u www-data -- php artisan migrate --force
runuser -u www-data -- php artisan db:seed --class=DemoSeeder --force
runuser -u www-data -- php artisan config:cache
runuser -u www-data -- php artisan route:cache
runuser -u www-data -- php artisan view:cache
runuser -u www-data -- php artisan iteacher:check-production
exec apache2-foreground
