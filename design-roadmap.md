# Дизайнерский roadmap «Крови на часовой башне»

Цель — перенести подготовленные макеты в единый адаптивный интерфейс.
Макеты и статусы актуальны на **19 ноября 2026 года**. Готовый HTML-прототип
или утверждённое изображение ещё не означают реализацию экрана в приложении.

## Цвета и стиль

Спокойная сливовая основа, пергаментный текст, бордовые основные действия,
мягкие скругления и сдержанные акценты. Выразительные эффекты — у карточки роли.

| Назначение | Цвета актуальных HTML-макетов |
| --- | --- |
| Фон и поверхности | `#17141D`, `#231E29` |
| Основной и вторичный текст | `#EEE3CD`, `#BBB3BE` |
| Основное действие и наведение | `#922D43`, `#A1364E` |
| Тёплый акцент и фокус | `#D2B786`, `#E6C57D` |
| Добрые и злые персонажи | `#9FBDE4`, `#E5A0AD` |
| Ауры добра и зла | `#3F9D65`, `#8341B4` |
| Карточка роли: пергамент и текст | `#EBD5AA`, `#2D211B` |

Основа значений — [стили правил](.design/game-experience/mockups/v2/rules/style.module.css)
и [карточки роли](.design/game-experience/mockups/v2/role-flow/style.module.css).
При переносе собрать общие цвета, размеры и шрифты в единые токены приложения.
В HTML используются Segoe UI/Arial и Georgia; целевая пара — Golos Text
для интерфейса и Cormorant Garamond для выразительных заголовков.
Цветовые значения сторон и статусов всегда дополнять текстом или символом.

## Реестр итоговых макетов

| Экран | Подготовленные макеты | Статус |
| --- | --- | --- |
| 01. Каталог игр | [Играть](.design/game-experience/mockups/v2/01-games-play.png), [Смотреть](.design/game-experience/mockups/v2/02-games-watch.png), [описание](.design/game-experience/mockups/v2/README.md) | Концепт v2, отдельное утверждение не зафиксировано |
| 02–03. Вход и регистрация | [HTML входа](.design/game-experience/mockups/v2/auth/index.html?screen=login), [HTML регистрации](.design/game-experience/mockups/v2/auth/index.html?screen=register), [все снимки и описание](.design/game-experience/mockups/v2/02-03-auth.md) | Утверждены; крестик исправлен после замечания |
| 04. Создание лобби | [HTML](.design/game-experience/mockups/v2/create-lobby/index.html), [шаги, режимы и снимки](.design/game-experience/mockups/v2/04-create-lobby.md) | Утверждено |
| 05. Ожидание игроков | [Игрок](.design/game-experience/mockups/v2/05-waiting-player.png), [готовность](.design/game-experience/mockups/v2/05-waiting-ready.png), [хост](.design/game-experience/mockups/v2/05-waiting-host.png), [описание](.design/game-experience/mockups/v2/05-waiting-lobby.md) | Утверждено с уточнением выравнивания нижних действий |
| 06. Экран игрока | [День](.design/game-experience/mockups/v2/06-player-game.png), [способность](.design/game-experience/mockups/v2/06-player-ability.png), [номинации](.design/game-experience/mockups/v2/06-player-nominees-five.png), [голосование](.design/game-experience/mockups/v2/06-player-voting-eight.png), [голос использован](.design/game-experience/mockups/v2/06-player-vote-used.png), [итог голосования](.design/game-experience/mockups/v2/06-player-vote-result.png), [описание](.design/game-experience/mockups/v2/06-player.md) | Утверждено |
| 06. Дополнение модератора | [HTML панели управления](.design/game-experience/mockups/v2/role-flow/index.html?scene=moderator), [описание](.design/game-experience/mockups/v2/07-14-role-flow.md) | Обсуждается отдельно от основного экрана |
| 07. Выбор карты и получение роли | [HTML раздачи](.design/game-experience/mockups/v2/role-flow/index.html?scene=deal), [состояния и снимки](.design/game-experience/mockups/v2/07-14-role-flow.md) | Последняя редакция ещё не утверждена |
| 09. Личный кабинет | [HTML](.design/game-experience/mockups/v2/account/index.html), [редактирование](.design/game-experience/mockups/v2/account/index.html?modal=edit), [история](.design/game-experience/mockups/v2/account/index.html?tab=history), [новый игрок](.design/game-experience/mockups/v2/account/index.html?state=empty), [описание и снимки](.design/game-experience/mockups/v2/09-account.md) | Утверждено |
| 10. Правила игры | [HTML](.design/game-experience/mockups/v2/rules/index.html), [описание](.design/game-experience/mockups/v2/10-rules.md) | Утверждено |
| 14. Карточка роли и ауры | [Добрая роль](.design/game-experience/mockups/v2/role-flow/index.html?scene=reveal-good), [злая роль](.design/game-experience/mockups/v2/role-flow/index.html?scene=reveal-evil), [описание и предыдущие кадры](.design/game-experience/mockups/v2/07-14-role-flow.md) | Последняя редакция ещё обсуждается |

Для раздачи, карточки роли и панели модератора актуальный источник — HTML:
снимки в их описании отражают предыдущие итерации. Все подготовленные варианты
и состояния доступны по ссылкам на описания экранов.

Первая подборка сохранена в [полной архивной галерее 01–14](.design/game-experience/mockups/v1/README.md).
В ней также находятся [наблюдение — 08](.design/game-experience/mockups/v1/08-spectator.png),
[каталог на телефоне — 11](.design/game-experience/mockups/v1/11-mobile-games.png),
[партия на телефоне — 12](.design/game-experience/mockups/v1/12-mobile-game.png)
и [Гримуар — 13](.design/game-experience/mockups/v1/13-storyteller.png).
Первая подборка не принята; карточка роли оставлена визуальным ориентиром.
Для этих четырёх экранов ещё нужны итоговые макеты v2.

## Шаги к итоговому дизайну

1. **Завершить согласование.** Уточнить каталог, раздачу, карточку роли,
   ауры и панель модератора. Подготовить недостающие экраны наблюдения,
   Гримуара и мобильные композиции.
2. **Собрать визуальную основу.** Объединить палитру, шрифты, размеры,
   скругления, поля, кнопки, вкладки и диалоги в общие токены и UI-компоненты.
   Подготовить переход на Tailwind и shadcn/ui с Radix, согласовав обновление
   правил проекта; пока в приложении действуют CSS Modules.
3. **Перенести основные экраны.** Собрать хедер, вход и регистрацию,
   каталог, создание и ожидание лобби, правила и личный кабинет.
   Переиспользовать существующие компоненты и подключить реальные данные.
4. **Собрать игровой интерфейс.** Перенести круг участников, раздачу,
   приватную роль, способности, чаты, номинации и голосование.
   Затем добавить согласованные интерфейсы модератора, Рассказчика и зрителя.
5. **Довести адаптивность и состояния.** Проверить узкие экраны, длинные имена,
   загрузку, отсутствие данных, ошибки, переподключение и недоступные действия.
   Все основные действия должны оставаться доступны с клавиатуры и на телефоне.
6. **Добавить эффекты.** Реализовать раскрытие роли и ауры по актуальному макету,
   пропуск анимации, повторное открытие и статичный вариант при уменьшенном
   движении. Оформление не должно раскрывать скрытые сведения.
7. **Сверить результат с макетами.** Проверить ширины 320, 360, 390, 768 и 1440 px,
   увеличение текста до 200%, контраст, фокус и основные пользовательские пути.
   Исправить расхождения, выполнить проверки проекта и отметить готовыми
   только фактически реализованные и проверенные экраны.

Подробные решения и ограничения проверок находятся в описаниях макетов.
Для дизайн-работ использовать [карту применения навыков](.design/game-experience/skills.md).
