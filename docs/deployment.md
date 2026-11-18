# Запуск и размещение

## Windows и Docker Desktop

Установите Git и [Docker Desktop для Windows](https://docs.docker.com/desktop/setup/install/windows-install/).
Включите поддерживаемый WSL 2 и Linux containers, запустите Docker Desktop.
Команда `docker info` должна показать доступный сервер. Для контейнерного
запуска отдельные Node.js, Go и PostgreSQL на Windows не нужны.

В PowerShell откройте каталог исходников:

```powershell
Copy-Item .env.example .env
```

В `.env` задайте собственный длинный `DB_PASSWORD`. Для локальной игры оставьте
`PUBLIC_ORIGIN=http://localhost:3000`. Не публикуйте `.env` в Git.

```powershell
docker compose config --quiet
docker compose up --build
```

Откройте [игру](http://localhost:3000) и
[готовность API](http://localhost:8080/health/ready). Compose ждёт PostgreSQL,
затем применяет миграции GORM, запускает API и клиент. При первом запуске
скачивание образов и сборка могут занять несколько минут. Для фонового запуска:

```powershell
docker compose up --build -d --wait
docker compose ps
docker compose logs --tail 100 api web migrate
```

Если порт занят, остановите прежний локальный API/web либо смените `API_PORT`,
`WEB_PORT` и точный `PUBLIC_ORIGIN`. Адрес в браузере должен совпадать с origin:
`localhost` и `127.0.0.1` считаются разными адресами. Контейнерный Next.js
обращается к `api:8080`; `API_INTERNAL_URL` в `.env` нужен локальной разработке.

Остановка с сохранением партий:

```powershell
docker compose down
```

Том `postgres_data` содержит аккаунты, роли, сообщения и журнал. Не используйте
`down -v` для сохранённой игры. После перезапуска активные партии восстанавливаются
на паузе; назначенный ведущий нажимает «Продолжить восстановленную партию».
Завершённые партии доступны участникам в разделе «Мои завершённые партии».

## Собственный сервер

Поддерживаемая топология — один экземпляр API и одна PostgreSQL на одном хосте
с Docker Engine/Compose v2. Нужны доменное имя, действующий TLS-сертификат,
HTTPS reverse proxy и резервное копирование БД. Настройте в `.env`
`PUBLIC_ORIGIN=https://game.example.org` и отдельный случайный `DB_PASSWORD`,
ограничьте доступ к файлу окружения. Сборка не требует публичного доступа к БД.
Настройки Compose для производства основаны на
[официальном руководстве Docker](https://docs.docker.com/compose/how-tos/production/).

`compose.yaml` связывает все три опубликованных порта только с `127.0.0.1`.
Оставьте это ограничение. Reverse proxy на хосте направляет HTTP в Next.js,
а WebSocket — в API; снаружи открыты только 80/443. Пример Nginx, замените домен
и пути сертификатов своими; `map` располагается в секции `http`:

```nginx
map $http_upgrade $blood_connection {
    default upgrade;
    '' close;
}

server {
    listen 80;
    server_name game.example.org;
    return 301 https://game.example.org$request_uri;
}

server {
    listen 443 ssl;
    server_name game.example.org;
    ssl_certificate /etc/letsencrypt/live/game.example.org/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/game.example.org/privkey.pem;

    location = /api/v1/ws {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $blood_connection;
        proxy_read_timeout 90s;
        proxy_buffering off;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Заголовок `Origin` должен проходить без подмены: API сравнивает его с
`PUBLIC_ORIGIN`. WebSocket требует upgrade и подпротокол `blood.v1`, cookies
на HTTPS получают `Secure`. Требования к прокси сверены с
[документацией Nginx](https://nginx.org/en/docs/http/websocket.html).
Сначала проверьте конфигурацию `nginx -t`, затем примените её штатным способом.

API намеренно не доверяет `X-Forwarded-For`: общий IP-лимит за прокси относится
ко всем участникам. Текущая версия предназначена для небольшой группы;
горизонтальное масштабирование и произвольная нагрузка этим руководством
не подтверждаются. Присутствие и уведомления находятся в памяти одного API.

```sh
docker compose config --quiet
docker compose up --build -d --wait
curl --fail https://game.example.org/api/v1/catalog
```

Проверьте регистрацию, вход, создание комнаты и WebSocket в браузере с точным
HTTPS-адресом. `pnpm smoke` и `pnpm smoke:auth` требуют Node.js 24 и pnpm 10;
вторая команда создаёт тестовые аккаунты. Выполняйте её на тестовом стенде.
Боевой HTTPS, DNS и сертификат проверяются отдельно на выбранном сервере.

## Резервная копия, обновление и восстановление

Перед обновлением остановите `web` и `api`, чтобы зафиксировать согласованное
состояние. Сделайте копию `postgres_data` либо PostgreSQL backup и проверьте
его восстановление на отдельной БД. Прикладные чтения, записи и миграции
выполняет только GORM; не исправляйте игровые JSON и таблицы вручную.
Журнал содержит закрытые роли и личные сведения: резервные копии требуют
того же ограничения доступа, что основная БД.

`pg_dump`/`pg_restore` используются только как административные средства
резервирования PostgreSQL. Например, из Linux shell на хосте:

```sh
docker compose stop web api
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -f /tmp/blood.backup'
docker compose cp db:/tmp/blood.backup ./blood.backup
```

Храните копию вне репозитория с ограниченными правами; не используйте PowerShell
`>` для двоичного дампа. Для пробного восстановления создайте отдельный Compose
project с другими портами и новым томом, скопируйте туда backup через
`docker compose cp`, выполните `pg_restore` в пустую БД до запуска API.
Не восстанавливайте дамп поверх единственной рабочей БД.

Обновите исходники до выбранного проверенного коммита и выполните
`docker compose up --build -d --wait`. API проверяет версию схемы, применяет
миграции GORM и восстанавливает активные партии на паузе. Старый API нельзя
запускать поверх более новой схемы. Для отката нужны совместимый образ и
предварительно проверенная копия БД. Во время проверки резервирования,
миграций и отката сохраняйте исходную копию без изменений.

## Границы выпуска

Результаты локальных проверок и оставшийся контейнерный допуск описаны в
[отчёте этапа 9](verification-stage9.md). Проверенная схема — версия 8.
Движок включает 99 персонажей коробки; социальные трактовки и границы
программного ведения перечислены в [политике автоматизации](../apps/api/internal/game/program.md).
Отсутствуют сброс забытого пароля, почта, глобальная админка, автоматический
TTL журнала и доставка уведомлений между несколькими API. Голос находится
вне приложения, пользовательские сценарии и дополнения не входят в объём.
