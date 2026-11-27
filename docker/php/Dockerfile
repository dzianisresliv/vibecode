# Образ PHP для Laravel: PHP-FPM (обрабатывает PHP-запросы от Nginx)
FROM php:8.4-fpm-alpine

# Драйвер, чтобы PHP умел работать с MySQL
RUN docker-php-ext-install pdo_mysql

# Composer внутри контейнера — ставить PHP-библиотеки без PHP на Mac
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Лимиты загрузки скриншотов (по умолчанию PHP принимает файл только до 2 МБ)
COPY uploads.ini /usr/local/etc/php/conf.d/uploads.ini

WORKDIR /var/www/html
