# Странники и Сказочники: ручное ведение

Повторно используются каталог коробки, `Apply`, адресные сведения, отдельная
проекция Гримуара и транзакции GORM. Новая библиотека не требуется: подключённые
библиотеки обеспечивают транспорт, проверку JSON и хранение, а способности
разрешаются существующим серверным движком. Каталог движка проверяется против
`apps/api/internal/catalog/data/catalog.json` командой `pnpm check:rules`.

Первоисточники: [русская книга, с. 24–26](https://hobbygames.ru/download/rules/krov-na-chasovoj-bashne-rules.pdf),
[Странники](https://wiki.bloodontheclocktower.com/Travellers),
[Сказочники](https://wiki.bloodontheclocktower.com/Fabled).
Официальные страницы сверены 17 ноября 2026 года. Ссылки на каждую карточку
также находятся в каталоге и справочнике приложения `/rules`.

## Странники

`admit_traveler` принимает существующую заявку, назначает роль и сторону.
Сервер берёт имя из аккаунта, добавляет членство и место, удаляет заявку и
сохраняет команду в одной транзакции. Публична роль, собственная сторона
доступна только Страннику и Рассказчику. Злой Странник узнаёт Демона без
приспешников и блефов. Вместимость — до 20 участников, обычный состав — 5–15.
Странники не добавляются в число живых для базовой победы зла.

Изгнание использует отдельное голосование: участвуют и мёртвые, жетоны не
расходуются, веса голосов не меняются способностями. Это отдельное действие,
которое не расходует казнь. При успешном изгнании Странник умирает; это
не удаление аккаунта из комнаты. Сохраняются история и право общения.

| Первоисточник | Реализованное поведение | Проверка |
| --- | --- | --- |
| [Нищий](https://wiki.bloodontheclocktower.com/Beggar) | Трезв и здоров, голосует только за переданные жетоны; передача собственного мёртвого голоса добровольна и сообщает сторону | `TestTravelerNightAndVoteEffects` |
| [Бюрократ](https://wiki.bloodontheclocktower.com/Bureaucrat) | Ночной выбор другого игрока, тройной вес голоса | `TestTravelerNightAndVoteEffects` |
| [Вор](https://wiki.bloodontheclocktower.com/Thief) | Ночной выбор другого игрока, отрицательный вес голоса | `TestTravelerNightAndVoteEffects` |
| [Стрелок](https://wiki.bloodontheclocktower.com/Gunslinger) | Дневная смерть одного из голосовавших при первом подсчёте | `TestTravelerAbilities/gunslinger` |
| [Козёл отпущения](https://wiki.bloodontheclocktower.com/Scapegoat) | Решение Рассказчика о замене казни игрока своей стороны | `TestTravelerAbilities/scapegoat` |
| [Подмастерье](https://wiki.bloodontheclocktower.com/Apprentice) | Полученная способность Горожанина или Приспешника при сохранённой публичной роли | `TestTravelerAbilities/apprentice` |
| [Епископ](https://wiki.bloodontheclocktower.com/Bishop) | Номинации делает Рассказчик | `TestTravelerAbilities/bishop` |
| [Судья](https://wiki.bloodontheclocktower.com/Judge) | Один раз принудительно проводит или отменяет чужую текущую казнь | `TestTravelerAbilities/judge` |
| [Матрона](https://wiki.bloodontheclocktower.com/Matron) | До трёх обменов мест за день, ограничение приватного общения | `TestTravelerAbilities/matron` |
| [Вудуист](https://wiki.bloodontheclocktower.com/Voudon) | Голосуют он и мёртвые, без расхода жетонов и порога половины живых | `TestExileVotesIgnoreAbilitiesGhostTokensAndNominationLimits` |
| [Бариста](https://wiki.bloodontheclocktower.com/Barista) | До заката трезвость и правдивая информация либо двойное действие с адресным уведомлением | `TestTravelerAbilities/barista` |
| [Сборщик костей](https://wiki.bloodontheclocktower.com/Bone_Collector) | Один раз возвращает мёртвому способность до заката | `TestTravelerAbilities/bonecollector` |
| [Мясник](https://wiki.bloodontheclocktower.com/Butcher) | Дополнительная номинация после первой казни | `TestTravelerAbilities/butcher` |
| [Чудак](https://wiki.bloodontheclocktower.com/Deviant) | Рассказчик подтверждает смешное поведение, предотвращающее изгнание | `TestTravelerAbilities/deviant` |
| [Куртизанка](https://wiki.bloodontheclocktower.com/Harlot) | Согласие на раскрытие роли подтверждает Рассказчик; возможна смерть обоих | `TestTravelerAbilities/harlot` |

Общие проверки: `TestAllFifteenTravelersAdmissionPrivacy`,
`TestTwentyPlayerLimitAndTravelerVictory`, интеграционный
`TestStage5ScriptsRejectLatePlayers`. Приложение фиксирует состав при старте.
Роль Странника можно получить при подготовке партии.

## Сказочники и решения человека

`fabled` публично добавляет или убирает Сказочника. `fabled_action`
записывает соответствующее решение Рассказчика. Сказочник не получает место
или членство, не является целью игровых нападений и не подвержен отравлению.
Социальные обстоятельства — нарушение помешательства, согласие Куртизанке,
шутки Чудака, причинная связь Ангела — подтверждает человек. Приложение не
приписывает истинность произвольному тексту и не анализирует внешний голос.

| Первоисточник | Проверяемое поведение (`TestFabledRoles`) |
| --- | --- |
| [Ангел](https://wiki.bloodontheclocktower.com/Angel) | Подтверждённое Рассказчиком последствие для виновника смерти новичка, с обязательной причиной |
| [Буддист](https://wiki.bloodontheclocktower.com/Buddhist) | Публичное правило молчания опытных игроков; его соблюдение во внешнем голосе ведёт человек |
| [Джинн](https://wiki.bloodontheclocktower.com/Djinn) | Публичное объявление особого правила взаимодействия |
| [Прорицатель](https://wiki.bloodontheclocktower.com/Doomsayer) | При ≥4 обычных живых каждый живой раз за игру вызывает смерть живого своей стороны |
| [Герцогиня](https://wiki.bloodontheclocktower.com/Duchess) | Добровольные дневные посещения, сведения следующей ночью только при ровно трёх посетителях; одно ложное число |
| [Выдумщик](https://wiki.bloodontheclocktower.com/Fibbin) | Однократная замена настоящего информационного ответа доброму игроку, без выдачи рядом исходной правды |
| [Скрипач](https://wiki.bloodontheclocktower.com/Fiddler) | Состязание двух выбранных кандидатов, приостановка способностей, отдельные голоса всех игроков без расхода жетонов, итог партии |
| [Адский библиотекарь](https://wiki.bloodontheclocktower.com/Hell%27s_Librarian) | Подтверждённое последствие за нарушение тишины с обязательным описанием причины |
| [Революционер](https://wiki.bloodontheclocktower.com/Revolutionary) | Соседи одной стороны с согласием, сохранение общей стороны и одна ложная регистрация одного из соседей |
| [Страж](https://wiki.bloodontheclocktower.com/Sentinel) | Подготовка допускает изменение числа Изгоев на −1/0/+1 |
| [Дух слоновой кости](https://wiki.bloodontheclocktower.com/Spirit_of_Ivory) | Текущее число злых обычных игроков ограничено исходным числом плюс один, включая мёртвых |
| [Игрушечник](https://wiki.bloodontheclocktower.com/Toymaker) | Обычные начальные сведения злых в малой партии; добровольный или принудительный пропуск ночной атаки |

Дополнительные проверки `TestFabledInteractions` охватывают ничью Скрипача,
заморозку способностей, защиту сообщений о смене роли от Выдумщика,
неизменённый ответ без траты способности, ровно трёх посетителей Герцогини,
одну ложную регистрацию и отсутствие закрытых решений в проекции игрока.
Поля команд описаны в [контракте](../../../../docs/contracts/README.md).
