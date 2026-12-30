# Развёртывание на своём сервере

Приложение не зависит от зарубежных облачных сервисов для хранения данных: база и файлы лежат на вашем сервере. Для клиентов из Казахстана разместите сервер, базу, файлы и резервные копии в дата-центре в Казахстане.

Инструкция рассчитана на Ubuntu 24.04. Целиком на чистом сервере она не прогонялась.

## 1. Что поставить

- Node.js 22 LTS
- PostgreSQL 16 или 17
- nginx и certbot (HTTPS)

## 2. База

Кодировка UTF8 и ICU-локаль обязательны, иначе поиск по кириллице будет зависеть от регистра.

```bash
sudo -u postgres createuser --pwprompt autoreport
sudo -u postgres createdb --owner=autoreport --encoding=UTF8 \
  --locale-provider=icu --icu-locale=ru-RU --template=template0 autoreport
```

PostgreSQL не открывайте в интернет.

## 3. Приложение

```bash
sudo useradd --system --create-home autoreport
sudo mkdir -p /opt/autoreport /var/lib/autoreport/uploads /var/backups/autoreport
# распакуйте проект в /opt/autoreport
sudo chown -R autoreport: /opt/autoreport /var/lib/autoreport /var/backups/autoreport
sudo chmod 700 /var/lib/autoreport/uploads /var/backups/autoreport
```

Файл `/opt/autoreport/.env` (права `600`):

```
DATABASE_URL="postgresql://autoreport:ПАРОЛЬ@127.0.0.1:5432/autoreport"
APP_URL="https://report.example.kz"
STORAGE_DIR="/var/lib/autoreport/uploads"
DEMO_MODE="false"
```

Сборка (от пользователя `autoreport`, в `/opt/autoreport`):

```bash
npm ci            # без --omit=dev: для миграций и create-owner нужны инструменты разработки
npm run build
npm run db:migrate
npm run create-owner -- --org "Название СТО" --email owner@example.kz --name "Имя Фамилия"
```

Пароль показывается один раз. Демо-данные (`db:seed`) на production не загружайте.

## 4. Служба

`/etc/systemd/system/autoreport.service`:

```ini
[Unit]
Description=AutoReport
After=network.target postgresql.service

[Service]
User=autoreport
WorkingDirectory=/opt/autoreport
Environment=NODE_ENV=production
ExecStart=/usr/bin/npm run start -- -H 127.0.0.1 -p 3000
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now autoreport
```

## 5. nginx и HTTPS

```nginx
server {
    server_name report.example.kz;
    client_max_body_size 11m;

    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    # Именно $remote_addr: так клиент не подменит адрес и не обойдёт ограничение попыток
    proxy_set_header X-Forwarded-For $remote_addr;

    # Секретный токен отчёта не должен оседать в журналах
    location /r/ {
        access_log off;
        proxy_pass http://127.0.0.1:3000;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
    }
}
```

```bash
sudo certbot --nginx -d report.example.kz
```

Проверьте и `error_log`: при ошибках nginx пишет туда полный адрес запроса. Ограничьте доступ к журналам и срок их хранения.

## 6. Резервные копии (обязательны)

Cron пользователя `autoreport`, каждую ночь:

```
15 2 * * * cd /opt/autoreport && set -a && . ./.env && set +a && ./scripts/backup.sh /var/backups/autoreport
```

- Копируйте архивы на второй сервер в Казахстане: копия на том же диске не спасёт.
- Шифруйте при передаче и хранении.
- Раз в месяц проверяйте восстановление:

```bash
createdb … autoreport_restore          # с теми же параметрами, что в разделе 2
pg_restore --no-owner -d autoreport_restore db-ДАТА.dump
tar -xzf files-ДАТА.tar.gz -C /tmp/restore-uploads
```

## 7. Обновление

```bash
./scripts/backup.sh /var/backups/autoreport   # сначала копия
# замените файлы проекта, не трогая .env
npm ci && npm run build && npm run db:migrate
sudo systemctl restart autoreport
```

## Перед запуском проверьте

- [ ] сайт открывается только по HTTPS
- [ ] `DEMO_MODE="false"`, демо-данных в базе нет
- [ ] порты 3000 и 5432 закрыты снаружи
- [ ] резервная копия создаётся и восстанавливается
- [ ] настроен мониторинг свободного места (фотографии)
