# Развёртывание на своём сервере

Приложение не зависит от зарубежных облачных сервисов для хранения данных: база и файлы лежат на вашем сервере. Для клиентов из Казахстана разместите сервер, базу, файлы и резервные копии в дата-центре в Казахстане.

Инструкция рассчитана на Ubuntu 24.04. Целиком на чистом сервере она не прогонялась.

Если приложение развёрнуто на Vercel с базой в Neon, прочитайте раздел [Vercel + Neon](#vercel--neon).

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

## Vercel + Neon

### Миграции сами не применяются

Сборка на Vercel (`npm run build`) выполняет только `prisma generate` и `next build`. База при этом не меняется. Если новый код ждёт колонку, которой в базе ещё нет, появится ошибка `P2022`. Поэтому миграции применяйте вручную, до деплоя кода с новой схемой.

### Как применить

1. В Neon создайте ветку (Branches → Create branch) от production: это копия базы на случай отката.
2. Возьмите **прямую** строку подключения (Connect → выключить Connection pooling). В имени хоста не должно быть `-pooler`. Приложению на Vercel оставьте прежнюю строку.
3. На своём компьютере, в папке проекта (той же версии, что развёрнута), после `npm ci` выполняйте команды по одной.

Windows (PowerShell):

```powershell
$env:DATABASE_URL='ПРЯМАЯ_СТРОКА_NEON'
npx prisma migrate status
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script
npm run db:migrate
npx prisma migrate status
Remove-Item Env:DATABASE_URL
```

Linux и macOS:

```bash
export DATABASE_URL='ПРЯМАЯ_СТРОКА_NEON'
npx prisma migrate status
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script
npm run db:migrate
npx prisma migrate status
unset DATABASE_URL
```

`migrate status` и `migrate diff` только читают базу. Базу меняет `npm run db:migrate` (`prisma migrate deploy`).

### Что проверить перед `db:migrate`

- `migrate status` показывает хост Neon без `-pooler`. Если переменная не задана, Prisma возьмёт адрес из `.env` или `localhost`.
- `migrate diff` показывает только ожидаемые изменения. Если там есть `DROP` или что-то незнакомое, остановитесь.
- Для обновления от 31.12.2026 ожидается одна непримененная миграция `20261231000000_work_item_restored` и один запрос:

  ```sql
  ALTER TABLE "WorkOrderItem" ADD COLUMN     "restoredSystem" BOOLEAN NOT NULL DEFAULT true;
  ```

  Уже записанные работы получат `true`, то есть «после работы всё исправно». Проверить, есть ли такие: `SELECT count(*) FROM "WorkOrderItem" WHERE "recommendationId" IS NOT NULL;`

`migrate status` при непримененных миграциях завершается с кодом 1: это не сбой.

### Если первую миграцию выполняли вручную (SQL Editor)

Тогда в базе нет истории Prisma: `migrate status` покажет обе миграции непримененными, а `db:migrate` остановится с ошибкой `P3005`. Убедитесь, что `migrate diff` показывает только запрос выше, отметьте первую миграцию применённой и повторите:

```bash
npx prisma migrate resolve --applied 20261229000000_init
npm run db:migrate
```

### Чего не делать

- `prisma migrate reset` и `prisma db push` на production.
- Редактировать уже применённые файлы миграций или добавлять вторую миграцию с той же колонкой (она упадёт с «column already exists»).

### Ограничения Vercel

- Диск функций доступен только на чтение (кроме временной `/tmp`), поэтому фото неисправностей и логотип с текущим `src/server/storage.ts` сохраняться не будут. Нужно объектное хранилище.
- Счётчик попыток хранится в памяти процесса и при нескольких экземплярах работает неполно.
- Персональные данные клиентов из Казахстана должны храниться в Казахстане: перед работой с реальными СТО обсудите размещение с юристом.
- После первого применения проверьте в Neon SQL Editor `SELECT 'Ж' ILIKE 'ж';`: должно быть `true`, иначе поиск по кириллице будет зависеть от регистра.

