# Проверка клиентских зависимостей

## Визуальная основа — 19 ноября 2026 года

После проверки существующих UI-примитивов выбрана актуальная коллекция
[shadcn/ui](https://ui.shadcn.com/docs/installation/next) на Base UI.
Готовые исходники адаптируются к FSD и React Compiler; отдельные пакеты Radix
не используются. Tailwind 4 подключается через официальный PostCSS-плагин.
Проверены официальные npm-метаданные, репозитории и совместимость с React 19.
Все версии закрепляются точно; статистика за **12–18 ноября 2026 года**,
получена 19 ноября через `https://api.npmjs.org/downloads/point/last-week/<package>`.

| Пакет | Версия | Скачиваний | Назначение и официальный проект |
| --- | --- | ---: | --- |
| `tailwindcss` | 4.3.5 | 190 424 610 | Токены и утилиты, [Tailwind](https://github.com/tailwindlabs/tailwindcss) |
| `@tailwindcss/postcss` | 4.3.5 | 62 569 184 | Сборка CSS, [Tailwind](https://github.com/tailwindlabs/tailwindcss) |
| `class-variance-authority` | 0.7.1 | 88 825 226 | Варианты компонентов shadcn, [CVA](https://github.com/joe-bell/cva) |
| `clsx` | 2.1.1 | 178 992 719 | Композиция классов, [clsx](https://github.com/lukeed/clsx) |
| `tailwind-merge` | 3.7.0 | 116 957 590 | Разрешение конфликтов утилит, [tailwind-merge](https://github.com/dcastil/tailwind-merge) |
| `lucide-react` | 1.76.0 | 142 758 813 | Иконки shadcn, [Lucide](https://github.com/lucide-icons/lucide) |
| `@base-ui/react` | 1.9.0 | 32 332 508 | Основа актуального shadcn/ui, [Base UI](https://github.com/mui/base-ui) |
| `shadcn` | 4.23.0 | 19 244 603 | CLI официального реестра, [shadcn/ui](https://github.com/shadcn-ui/ui) |

`shadcn` — инструмент разработки; в браузер поставляются исходники компонентов.
Новая библиотека форм не требуется: сохраняется React Hook Form.
Golos Text и Cormorant Garamond загружены из [Google Fonts](https://github.com/google/fonts)
вместе с SIL OFL 1.1; `next/font/local` исключает сетевую загрузку шрифтов при сборке.

Дата проверки: **17 ноября 2026 года**. Период статистики npm:
**9–15 ноября 2026 года** (`last-week`). Все прямые зависимости клиента
превышают установленный порог **100 000 скачиваний в неделю**.

| Пакет | Версия | Скачиваний за неделю | Назначение и источник |
| --- | --- | ---: | --- |
| `next` | 16.4.6 | 94 442 807 | App Router, [официальный проект](https://github.com/vercel/next.js), [npm API](https://api.npmjs.org/downloads/point/last-week/next) |
| `react` | 19.3.1 | 260 880 973 | Интерфейс, [официальный проект](https://github.com/facebook/react), [npm API](https://api.npmjs.org/downloads/point/last-week/react) |
| `react-dom` | 19.3.1 | 246 326 262 | Отрисовка React, [официальный проект](https://github.com/facebook/react), [npm API](https://api.npmjs.org/downloads/point/last-week/react-dom) |
| `@types/node` | 24.19.2 | 634 618 160 | Типы Node.js, [DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped), [npm API](https://api.npmjs.org/downloads/point/last-week/%40types%2Fnode) |
| `@types/react` | 19.3.0 | 235 009 646 | Типы React, [DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped), [npm API](https://api.npmjs.org/downloads/point/last-week/%40types%2Freact) |
| `@types/react-dom` | 19.3.0 | 199 488 063 | Типы React DOM, [DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped), [npm API](https://api.npmjs.org/downloads/point/last-week/%40types%2Freact-dom) |
| `eslint` | 9.39.5 | 207 051 018 | Статический анализ, [официальный проект](https://github.com/eslint/eslint), [npm API](https://api.npmjs.org/downloads/point/last-week/eslint) |
| `eslint-config-next` | 16.4.6 | 49 399 370 | Проверки Next.js и доступности, [официальный проект](https://github.com/vercel/next.js), [npm API](https://api.npmjs.org/downloads/point/last-week/eslint-config-next) |
| `typescript` | 5.9.3 | 427 220 745 | Проверка типов, [официальный проект](https://github.com/microsoft/TypeScript), [npm API](https://api.npmjs.org/downloads/point/last-week/typescript) |

ESLint 9 выбран из-за заявленной совместимости используемых плагинов Next.js:
у `eslint-plugin-import`, `eslint-plugin-jsx-a11y` и `eslint-plugin-react`
на момент проверки нет полной peer-совместимости с ESLint 10. Переход
на ESLint 10 выполняется вместе с совместимыми версиями плагинов.

Ссылки `last-week` возвращают подвижный период; при следующем добавлении
зависимости статистика проверяется заново. Числа выше — снимок указанного
периода, а не гарантия безопасности пакета. Условия выбора описаны
в `apps/web/AGENTS.md`.

## Инструменты проверки первого этапа

`ajv` **8.20.0** добавлен только в корневые `devDependencies`: он проверяет
JSON Schema 2020-12 и схемы OpenAPI, в клиентский bundle не входит.
Уже подключённые Next.js/TypeScript и GORM не заменяют валидатор схем;
собственная реализация JSON Schema не нужна.

Проверено 17 ноября 2026 года: **527 553 817** скачиваний за 9–15 ноября
по [npm Downloads API](https://api.npmjs.org/downloads/point/last-week/ajv).
Версия и [официальный репозиторий](https://github.com/ajv-validator/ajv)
подтверждены метаданными npm; возможности сверены с
[документацией Ajv](https://ajv.js.org/json-schema.html).
Точная версия закреплена в `package.json` и `pnpm-lock.yaml`.

`ajv-formats` **3.0.1** — корневое дополнение Ajv для проверки `date-time`
по RFC 3339. Оно заменяет недостаточную проверку даты регулярным выражением.
Официальные метаданные npm подтвердили версию и
[репозиторий](https://github.com/ajv-validator/ajv-formats).
На 17 ноября 2026 года [npm Downloads API](https://api.npmjs.org/downloads/point/last-week/ajv-formats)
показал **211 076 768** скачиваний за 10–16 ноября. Пакет не входит в bundle
клиента; точная версия сохранена в lockfile.

Каталог правил и smoke-проверка используют встроенные средства Node.js.
Миграции переиспользуют GORM и PostgreSQL driver; достаточность проверена по
[документации миграций](https://gorm.io/docs/migration.html) и
[транзакций](https://gorm.io/docs/transactions.html).

## Аккаунты и безопасность — этап 2

Проверено 17 ноября 2026 года: существующих аккаунтов, транспорта WebSocket
и политики доступа в проекте не было. Переиспользованы GORM, DTO,
генератор контрактов и React; новых прямых npm-зависимостей нет.
Для Go закреплены версии в `go.mod`/`go.sum`:

| Библиотека | Версия | Назначение и первичная документация |
| --- | --- | --- |
| `github.com/alexedwards/argon2id` | 1.0.0 | [Готовое создание и сравнение PHC-хешей](https://pkg.go.dev/github.com/alexedwards/argon2id); свой парсер хеша не нужен |
| `golang.org/x/crypto` | 0.53.0 | [Argon2id](https://pkg.go.dev/golang.org/x/crypto/argon2), транзитивная реализация; версия совместима с Go 1.25 |
| `github.com/coder/websocket` | 1.8.15 | [Upgrade, Origin, кадры, предел размера и закрытие](https://pkg.go.dev/github.com/coder/websocket@v1.8.15); свой WebSocket-протокол не пишется |
| `golang.org/x/time` | 0.14.0 | [Готовый token bucket](https://pkg.go.dev/golang.org/x/time/rate) для HTTP, аккаунтов и команд |
| `github.com/santhosh-tekuri/jsonschema/v6` | 6.0.2 | [Валидация JSON Schema 2020-12](https://pkg.go.dev/github.com/santhosh-tekuri/jsonschema/v6); переиспользована существующая схема |

Argon2id настроен по второму варианту [RFC 9106, раздел 4](https://www.rfc-editor.org/rfc/rfc9106.html#section-4):
64 МиБ, 3 прохода, 4 потока, соль 16 байт, ключ 32 байта. Одновременно
вычисляются максимум два хеша. Защита HTTP переиспользует
[`http.CrossOriginProtection`](https://pkg.go.dev/net/http#CrossOriginProtection)
из Go 1.25 и дополняется сессионным CSRF-токеном, точным `PUBLIC_ORIGIN`
и `SameSite=Strict`. Случайные токены создаются стандартным `crypto/rand`.

## Комнаты и общение — этап 3

Проверено 17 ноября 2026 года: модели `Room`, `Membership`, `Conversation`,
политика доступа, генератор DTO и защищённый транспорт уже существуют.
Переиспользованы эти модули, общий HTTP-клиент вынесен из компонента аккаунта.
Новых npm- или Go-зависимостей нет.

- GORM обеспечивает [транзакции](https://gorm.io/docs/transactions.html),
  [блокировки строк и условия запросов](https://gorm.io/docs/advanced_query.html#Locking)
  и миграцию схемы 2 → 3. Свой механизм блокировок или SQL-драйвер не нужен.
- [coder/websocket](https://pkg.go.dev/github.com/coder/websocket@v1.8.15)
  обеспечивает кадры, upgrade и закрытие; существующий транспорт расширен
  подписками и адресными проекциями. Уведомления внутри одного процесса
  используют стандартные каналы Go, записи сохраняются в PostgreSQL.
- React и браузерный `WebSocket` обеспечивают формы, подписки, heartbeat и
  переподключение; отдельная библиотека чата/глобального состояния не нужна.
- Проверка входа переиспользует JSON Schema, готовый валидатор Go и Ajv.
  Имена и сообщения отображаются как текст React, без HTML-вставок.

## Игровое ядро и ручной режим — этап 4

Перед реализацией проверены `access`, `httpapi`, каталог правил, тесты,
`go.mod` и клиентские зависимости. Переиспользованы блокировка комнаты,
транзакции GORM, JSON-сериализатор GORM, сессии, CSRF, ограничения частоты,
персональные WebSocket-снимки, React и существующий генератор контрактов.
Новых Go- и npm-зависимостей нет.

Возможности хранения сверены с официальной документацией GORM:
[транзакции](https://gorm.io/docs/transactions.html),
[блокировки](https://gorm.io/docs/advanced_query.html#Locking),
[JSON-сериализатор](https://gorm.io/docs/serializer.html).
Рассадка использует стандартный
[`crypto/rand.Int`](https://pkg.go.dev/crypto/rand#Int).

Рассмотрен [Town Square](https://github.com/bra1n/townsquare) — готовый
виртуальный Гримуар и площадка на Vue. Его клиентская модель и стек
не предоставляют требуемый серверный Go-движок с персональными проекциями
и транзакционным хранением. Поэтому правила реализованы отдельным Go-модулем
поверх существующего транспорта. Источники поведения и тесты указаны
в [описании правил движка](../apps/api/internal/game/RULES.md).

## Этап 6 — 18 ноября 2026 года

Новые зависимости не добавлены. Обработка способностей, каталог, порядок ночи,
проверка составов и персональные проекции уже существуют в Go-движке;
формы и конструктор используют React и существующие контрактные типы.
Готовые универсальные валидаторы не устанавливают истинность игрового текста:
структуру проверяют уже подключённые JSON Schema-библиотеки, а конечный набор
игровых предикатов вычисляется сервером.

Для воспроизводимых решений использованы стандартные
[`crypto/rand`](https://pkg.go.dev/crypto/rand),
[`crypto/sha256`](https://pkg.go.dev/crypto/sha256) и
[`math/rand/v2.ChaCha8`](https://pkg.go.dev/math/rand/v2#ChaCha8).
Их возможности проверены по официальной документации Go. Seed и выбранные
команды сохраняются существующим
[JSON-сериализатором GORM](https://gorm.io/docs/serializer.html).
Собственный генератор случайных чисел, новый ORM и дублирующий движок правил
не создавались; новый код связывает прежние механики с политикой программы.

## Форматирование web — 18 ноября 2026 года

Добавлен официальный пакет `prettier` версии `3.10.1` в devDependencies клиента.
Назначение — единое форматирование web по `apps/web/.prettierrc.json`.
Подключённые ESLint и EditorConfig не предоставляют полноценного форматера.

Проверка 18.11.2026 через [npm Downloads API](https://api.npmjs.org/downloads/point/last-week/prettier):
190 412 734 скачивания за 11–17 ноября 2026 года, выше порога 100 000.
[Метаданные npm](https://registry.npmjs.org/prettier/latest) подтвердили версию,
официальный [репозиторий](https://github.com/prettier/prettier) и Node.js >=14,
совместимый с Node.js 24 проекта.
[Документация конфигурации](https://prettier.io/docs/configuration) подтверждает
поддержку локального JSON-конфига. Сгенерированные DTO исключены из обработки.

## Миграция клиента — 18 ноября 2026 года

Официальный npm Downloads API за 11–17.11.2026 подтвердил:

| Пакет | Точная версия | Скачивания | Назначение |
| --- | --- | ---: | --- |
| oxlint | 1.94.0 | 50 463 774 | Линтинг вместо ESLint |
| oxfmt | 0.79.0 | 31 448 490 | Форматирование вместо Prettier |
| react-hook-form | 7.92.0 | 66 205 193 | Управление формами |
| @tanstack/react-query | 5.108.0 | 89 558 516 | Серверное состояние |
| zustand | 5.1.0 | 94 917 307 | Клиентское состояние |

Источники: https://api.npmjs.org/downloads/point/last-week/<package>,
https://registry.npmjs.org/<package>/latest. Репозитории: oxc-project/oxc,
react-hook-form/react-hook-form, TanStack/query, pmndrs/zustand.
Все пакеты совместимы с Node.js 24. Возможности сверены с официальными
документациями Oxc, React Hook Form, TanStack Query и Zustand.
По уточнению пользователя вместо Effector используется Zustand.

## React Compiler — 18 ноября 2026 года

Добавлен официальный `babel-plugin-react-compiler` версии `1.0.0` в devDependencies.
Назначение — автоматическая мемоизация через `reactCompiler: true` в Next.js 16.
Пакет совместим с установленным React 19; отдельный runtime не требуется.
Официальный npm Downloads API за 11–17 ноября 2026 года: **29 744 170** скачиваний.
Источник: https://api.npmjs.org/downloads/point/last-week/babel-plugin-react-compiler.
Метаданные: https://registry.npmjs.org/babel-plugin-react-compiler/latest.
Репозиторий: https://github.com/facebook/react/tree/main/compiler/packages/babel-plugin-react-compiler.
Возможности сверены с https://nextjs.org/docs/app/api-reference/config/next-config-js/reactCompiler
и https://react.dev/learn/react-compiler/installation. Ручные useCallback/useMemo удалены.
