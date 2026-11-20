# Серверный движок ручного режима

Базовые правила «Туч сгущаются» проверены **17 ноября 2026 года**,
расширения пятого этапа — **18 ноября 2026 года**. Движок работает с 5–15
обычными игроками и до 20 участниками со Странниками, с отдельным
человеком-Рассказчиком. Способности двух других сценариев описаны в
[bmr.md](bmr.md) и [snv.md](snv.md), Странники и Сказочники — в
[extras.md](extras.md). Программный Рассказчик использует эти обработчики
и отдельную [политику автоматических решений](program.md).

## Повторное использование и граница ответственности

Перед реализацией проверены существующие `access`, `contracts`, `httpapi`,
тесты, зависимости `go.mod` и официальный каталог `apps/api/internal/catalog/data/catalog.json`.
Игровых правил в них не было: уже существовали права, комнаты и транспорт.
Сохранены официальные идентификаторы 22 ролей и порядок ночи из каталога.
GORM отвечает за транзакции в `access`, существующие HTTP/WebSocket — за
доставку. Эти библиотеки не реализуют способности персонажей и разрешение
голосования, поэтому правила находятся в отдельном чистом Go-пакете.
Новых зависимостей нет; используются стандартные `encoding/json`, `sort`
и средства работы со строками. Случайную рассадку формирует хранилище при
старте, после чего передаёт в движок уже сохранённые места.

`New` создаёт подготовку. Необязательный состав можно передать сразу или
задать командой `configure`. `Apply` сначала копирует состояние и заменяет
оригинал только после успешной команды; ошибка не оставляет частично
изменённую партию. Хранилище последовательно вызывает `Apply` под блокировкой
строки комнаты, проверяет членство и полномочия и сохраняет результат GORM.
Доверенный аргумент `storyteller` вычисляет серверная политика доступа.

`State` никогда не отправляется игрокам напрямую. `Project` формирует отдельный
DTO по разрешённым полям: общедоступное состояние, собственная показанная роль,
собственные сведения и собственный присланный ночной выбор. Только отдельный
Рассказчик получает `grimoire`. Его состав не включает переписки комнаты.

## Проверяемые общие правила

Первоисточники: [подготовка](https://wiki.bloodontheclocktower.com/Setup),
[объяснение правил, редакция 1310](https://wiki.bloodontheclocktower.com/index.php?title=Rules_Explanation&oldid=1310),
[состояния, редакция 1039](https://wiki.bloodontheclocktower.com/index.php?title=States&oldid=1039),
[способности, редакция 1376](https://wiki.bloodontheclocktower.com/index.php?title=Abilities&oldid=1376).
Состав и ночной порядок дополнительно сверены с закреплённым официальным
JSON в `apps/api/internal/catalog/data/upstream/`.

- Состав проверяется по таблице числа игроков: один Демон; 1/2/3 Приспешника
  при 5–9/10–12/13–15 игроках; обычное число Изгоев и поправка Барона +2.
  Роли уникальны. Пьянице показывают отсутствующего Горожанина, который
  исключается также из трёх ролей для блефа. Для Гадалки выбирают доброго
  игрока как красную селёдку. При 5–6 игроках нет начальных сведений о злой
  команде. Проверки: `TestSetupAndBaronDrunk`,
  `TestSetupPlayerCountTableAndDrunkDraw`,
  `TestDelayedScarletNotificationAndInitialEvilInfo`.
- Настоящая роль, показанная роль и сторона хранятся отдельно. Ночная смерть
  немедленно выключает способность, но до рассвета не меняет публичную жизнь.
  Если ночью наступила победа, смерти объявляются перед итогом партии.
  Проверки: `TestProjectionSecretsAndPublicDeath`,
  `TestTerminalNightPublishesDeathBeforeVictory`.
- Фазы: подготовка → первая ночь → рассвет → день → номинации → казнь →
  закат → следующая ночь. Рассказчик вручную разрешает ночную очередь;
  обязательный выбор не генерируется. Нельзя пропустить неразрешённый шаг.
  Проверки: `TestNightOrderAndPhases`, `TestCompleteManualGame`.
- Живой игрок номинирует не более одного раза в день; одного игрока можно
  номинировать не более одного раза в день. Мёртвого можно выдвинуть и казнить.
  Подсчёт идёт по сохранённым местам, начиная со следующего за номинантом,
  сам номинант — последний. Порог равен `ceil(число живых / 2)`.
  Наибольшее достигшее порога число голосов создаёт кандидата на казнь;
  равенство отменяет кандидата, пока другой результат не превысит его.
  Проверка: `TestNominationsVotingGhostAndTies`.
- Игроки меняют поднятую руку до подсчёта своего места. Рассказчик фиксирует
  по одному месту. Голос мёртвого расходуется только при подсчитанном «за».
  Присутствие в сети не меняет состав круга. Проверки:
  `TestNominationsVotingGhostAndTies`, интеграционные тесты `access`.
- Казнь и смерть от казни — разные события: отдельный маркер смерти нужен
  Гробовщику, факт любой казни нужен Мэру. Маркеры очищаются перед новым днём.
  Проверки: `TestExecutingDeadPlayerDoesNotWakeUndertakerOrWinMayor`,
  `TestPersistentEffectsExpireAndUndertakerDoesNotRepeat`.
- Гибель настоящего Демона приводит к доброй победе после обработки передачи
  роли; два оставшихся живых при живом Демоне — к злой. Особые условия
  Святого и Мэра проверяются отдельно. Определение Отшельника Демоном не
  считается наличием настоящего Демона. Проверки:
  `TestImpScarletWomanAndVictory`, `TestRecluseSlayerAndSaintPoison`,
  `TestEvilWinPoisonedDemonAndNoHiddenChoiceErrors`.

## Решения человека-Рассказчика

`night_choice` сохраняет роль, которую назвал игрок, и его цели независимо
от настоящей роли, здоровья и фактической жизни. Это собственное сообщение,
а не проверка способности. `night_resolve` разрешает текущий шаг закрытой
очереди. Можно взять сохранённый выбор соответствующей роли либо явно
записать выбор, полученный Рассказчиком вне браузера.

Для Шеф-повара, Эмпата и Гадалки здоровая способность вычисляет ответ на
сервере. Для Прачки, Библиотекаря и Следователя Рассказчик выбирает две цели
и узнаваемую роль; сервер проверяет истинность с учётом допустимой регистрации.
Для опьянённого или отравленного персонажа разрешаются ложные структурированные
сведения. Для отравленного Шпиона можно передать `assignments`, задающие
ложные роли в показываемом снимке Гримуара. Без них допустима правдивая картина.

Поле `registration` задаёт определение персонажа только для текущего действия:
`{ "идентификатор игрока": "роль либо good/evil" }`. У обычного игрока
нельзя изменить настоящую роль или сторону. Здоровый Шпион может определяться
добрым, Горожанином или Изгоем; здоровый Отшельник — злым, Приспешником или
Демоном. Эти возможности действуют и после смерти. Отравление их отключает.
Регистрация не меняет настоящую сторону, способности, состав или победителя.

Шеф-повар допускает уточнение отдельно для каждой соседней пары:
`{ "игрок|его сосед": "evil" }`. Обычное значение по игроку остаётся
значением по умолчанию. Первоисточник прямо показывает Отшельника между Бесом
и Отравителем, определяющегося по-разному в двух парах и дающего число 1:
[Chef, редакция 3193, Examples](https://wiki.bloodontheclocktower.com/index.php?title=Chef&oldid=3193).
Проверка: `TestChefRegistersReclusePerPair`.

Публичные `slayer` и `nominate` сначала создают одинаковое ожидающее действие.
Рассказчик разрешает его через `resolve_slayer` или `resolve_nomination`,
при необходимости выбирая регистрацию Шпиона или Отшельника. Команды игрока
не сообщают, есть ли у него настоящая способность. Повторный или ложный
выстрел остаётся публичным блефом без механического эффекта.

При атаке Беса `targets[0]` — исходная цель; `targetId` — необязательное
перенаправление смерти здоровым Мэром; `successorId` — выбор живого
Приспешника при самосмерти Беса, если нет обязательной Алой женщины.
Перенаправление на самого Беса тоже может потребовать передачи роли.

## Способности всех 22 ролей

Ссылки ведут в официальный справочник. Для наиболее спорных взаимодействий
указаны редакции, идентификаторы которых прочитаны в ссылках `Permanent link`
17 ноября 2026 года. Некоторые обращения к URL постоянных редакций возвращали
ошибку сервера; содержание сверено по доступным обычным страницам той же даты.

| Роль и первоисточник | Реализованное поведение | Основные тесты |
| --- | --- | --- |
| [Прачка](https://wiki.bloodontheclocktower.com/Washerwoman) | Начальная пара и роль Горожанина; допустима регистрация Шпиона | `TestInformationRolesAndRegistration/washerwoman`, `TestNightFalseInformationOnlyWhenImpaired` |
| [Библиотекарь](https://wiki.bloodontheclocktower.com/Librarian) | Пара и роль Изгоя либо отсутствие определяющихся Изгоями | `TestInformationRolesAndRegistration/librarian_zero` |
| [Сыщик](https://wiki.bloodontheclocktower.com/Investigator) | Пара и роль Приспешника, включая Отшельника | `TestInformationRolesAndRegistration/investigator` |
| [Повар](https://wiki.bloodontheclocktower.com/Chef) | Круговые соседние злые пары и отдельная регистрация на каждой паре | `TestInformationRolesAndRegistration/chef`, `TestChefRegistersReclusePerPair` |
| [Эмпат](https://wiki.bloodontheclocktower.com/Empath) | Два ближайших живых соседа; мёртвые места пропускаются | `TestInformationRolesAndRegistration/empath_skips_dead` |
| [Гадалка](https://wiki.bloodontheclocktower.com/Fortune_Teller) | Две разные цели, Демон по регистрации и постоянная добрая красная селёдка | `TestInformationRolesAndRegistration/fortune_teller_red_herring` |
| [Гробовщик](https://wiki.bloodontheclocktower.com/Undertaker) | Роль умершего от сегодняшней казни; казнь мёртвого не даёт сведений | `TestInformationRolesAndRegistration/undertaker_dead_executed_role`, `TestExecutingDeadPlayerDoesNotWakeUndertakerOrWinMayor` |
| [Монах](https://wiki.bloodontheclocktower.com/Monk) | Ночью после первой выбирает другого игрока, защита от Демона до рассвета | `TestPoisonDrunkSoldierMonk`, `TestPersistentEffectsExpireAndUndertakerDoesNotRepeat` |
| [Смотритель воронов](https://wiki.bloodontheclocktower.com/Ravenkeeper) | При ночной смерти выбирает игрока и узнаёт роль с учётом регистрации | `TestRavenkeeperSpyAndButler` |
| [Девственница](https://wiki.bloodontheclocktower.com/index.php?title=Virgin&oldid=3211) | Первая номинация тратит способность даже при отравлении; номинатор-Горожанин немедленно казнён, дальнейших номинаций нет | `TestVirginSlayerAndBluffs` |
| [Истребитель](https://wiki.bloodontheclocktower.com/Slayer) | Один настоящий дневной выстрел, включая расход при отравлении; публичный блеф доступен всем | `TestVirginSlayerAndBluffs`, `TestRecluseSlayerAndSaintPoison` |
| [Солдат](https://wiki.bloodontheclocktower.com/Soldier) | Здоровый не гибнет от Демона, отравленный теряет защиту | `TestPoisonDrunkSoldierMonk`, `TestCompleteManualGame` |
| [Мэр](https://wiki.bloodontheclocktower.com/index.php?title=Mayor&oldid=3261) | Необязательное перенаправление ночной смерти, защита новой цели учитывается; победа при трёх живых без казни | `TestMayorRedirectionAndWin`, `TestMayorBounceToImpSupportsExplicitSuccessor` |
| [Дворецкий](https://wiki.bloodontheclocktower.com/index.php?title=Butler&oldid=3262) | Ночной хозяин и личная памятка о голосовании; ошибочный голос считается по прямому указанию справочника, чтобы не раскрыть роль | `TestRavenkeeperSpyAndButler` |
| [Пьяница](https://wiki.bloodontheclocktower.com/Drunk) | Раздельные настоящая и показанная роли, имитация ночных сведений без способности | `TestSetupAndBaronDrunk`, `TestPoisonDrunkSoldierMonk`, `TestProjectionSecretsAndPublicDeath` |
| [Отшельник](https://wiki.bloodontheclocktower.com/index.php?title=Recluse&oldid=3229) | Выбираемая регистрация роли и стороны, в том числе мёртвого; может погибнуть от Убийцы без победы добра | `TestInformationRolesAndRegistration`, `TestRecluseSlayerAndSaintPoison`, `TestChefRegistersReclusePerPair` |
| [Святой](https://wiki.bloodontheclocktower.com/Saint) | Поражение добра при смерти от казни; отравление отключает условие | `TestImpScarletWomanAndVictory`, `TestRecluseSlayerAndSaintPoison` |
| [Барон](https://wiki.bloodontheclocktower.com/Baron) | +2 Изгоя вместо двух Горожан при подготовке; действие не зависит от последующего здоровья | `TestSetupAndBaronDrunk`, `TestSetupPlayerCountTableAndDrunkDraw` |
| [Отравитель](https://wiki.bloodontheclocktower.com/index.php?title=Poisoner&oldid=3234) | Отравление ночью и следующим днём; прекращение на закате, при смерти или превращении источника | `TestPoisonDrunkSoldierMonk`, `TestPersistentEffectsExpireAndUndertakerDoesNotRepeat` |
| [Блудница](https://wiki.bloodontheclocktower.com/index.php?title=Scarlet_Woman&oldid=3267) | При ≥5 живых до смерти Демона становится Бесом раньше проверки победы; узнаёт о дневной смене ночью | `TestImpScarletWomanAndVictory`, `TestDelayedScarletNotificationAndInitialEvilInfo` |
| [Шпион](https://wiki.bloodontheclocktower.com/index.php?title=Spy&oldid=3269) | Личный ночной снимок Гримуара, метки и красная селёдка; выбор доброй регистрации, включая мёртвого | `TestRavenkeeperSpyAndButler`, `TestInformationRolesAndRegistration`, `TestNightFalseInformationOnlyWhenImpaired` |
| [Бес](https://wiki.bloodontheclocktower.com/index.php?title=Imp&oldid=3242) | После первой ночи выбирает любую цель; самосмерть передаёт роль живому Приспешнику, Алая женщина имеет приоритет | `TestImpScarletWomanAndVictory`, `TestMayorBounceToImpSupportsExplicitSuccessor`, `TestCompleteManualGame` |

## Вариант проекта: голосование по кандидатам и выбор карты

Для новых партий API включает `candidateVoting`. Основание — согласованная
[модель экрана игрока](../../../../.design/game-experience/mockups/v2/06-player.md).
Это изменение правил проекта: официальные правила допускают поддержку нескольких
номинаций живым игроком. Сохранённые партии без этого признака продолжаются
по прежней схеме поднятых рук.

Сначала собираются номинации и разрешаются их немедленные последствия.
После закрытия сбора открываются общие окна кандидатов по номерам мест.
Игрок подтверждает окончательный голос только текущему кандидату (`targetId`
обязателен); повторный голос и запоздалое действие для другого окна отклоняются
атомарно. Расход голоса сохраняется до следующего дня. Веса, порог, равенство,
посмертные голоса и отдельное голосование за изгнание используют существующий
движок. Скрытое состояние Вудуиста не меняет приём одинакового публичного выбора:
действительность голоса определяется при подсчёте.

Проверки: `TestCandidateRoundOrderVotePersistenceAndTie`,
`TestCandidateRoundGhostThresholdAndReset`,
`TestCandidateProgramRoundAndPublicProjection`,
`TestCandidateVoudonInputDoesNotRevealImpairment`; полные ручные партии HTTP/WS
также проходят новый круг кандидатов.

Раздача — интерфейс получения уже назначенного сервером персонажа.
Выбор закрытой обложки не меняет назначенную роль и не раскрывает роли других.
Сервер сохраняет номер карты и очередь по местам; до выбора личная роль
отсутствует в проекции. До первого выбора отдельный Рассказчик может уточнить
состав; после первого выбора состав фиксируется до завершения раздачи.
Проверки: `TestRoleDealPrivacyOrderAndRecovery`, интеграционные помощники
`finishRoleDeal` и `finishHTTPDeal` проходят действующие команды, а не подменяют
состояние раздачи в БД.

## Воспроизведение

Из корня репозитория:

```powershell
node scripts/go.mjs test ./internal/game
node scripts/go.mjs vet ./internal/game
```

Эти проверки чистого движка не требуют PostgreSQL. Сохранение, авторизация,
одновременные запросы, повтор старта, WebSocket и восстановление проверяются
отдельно в `internal/access` и `internal/httpapi`. Перечень выполненных
интеграционных проверок и ограничения окружения находятся в отчёте этапа 4.
