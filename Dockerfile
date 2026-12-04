FROM node:22-bookworm-slim AS frontend
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY vite.config.js ./
COPY resources ./resources
RUN npm run build

FROM php:8.4-apache-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends git unzip libsqlite3-dev libonig-dev libzip-dev \
    && docker-php-ext-install -j2 pdo_sqlite mbstring bcmath zip opcache \
    && a2enmod rewrite headers \
    && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
WORKDIR /var/www/iteacher
COPY . .
COPY --from=frontend /build/public/build ./public/build
RUN composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader \
    && composer check-platform-reqs --no-dev \
    && mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache /var/www/iteacher-demo \
    && chown -R www-data:www-data storage bootstrap/cache /var/www/iteacher-demo \
    && sed -i 's/Listen 80/Listen 8080/' /etc/apache2/ports.conf
COPY deploy/demo/apache.conf /etc/apache2/sites-available/000-default.conf
EXPOSE 8080
CMD ["sh", "deploy/demo/start.sh"]
