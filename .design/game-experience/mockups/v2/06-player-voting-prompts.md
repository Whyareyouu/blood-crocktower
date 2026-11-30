# Номера мест и голосование: промпты

Дата: **19 ноября 2026 года**. Встроенный `image_gen`.
Пользователь выбрал один голос одному кандидату за круг.
Ниже — создание и очистка примеров расхода голоса и итогов.
Макеты не являются реализацией правил на сервере.

## Голос уже использован

```text
Use case: ui-mockup. EDIT the attached accepted Russian desktop player screenshot into the updated custom nomination/voting design explicitly requested by the user. ONE full-size landscape screenshot, original 1568x1003 proportions.
PRESERVE the calm dark matte plum and ivory styling, clean Golos-style sans-serif UI, serif ONLY in clocktower wordmark, top navigation "Играть"/"Правила", account А far right, room "Вечер во Вранском Лесу", scenario "Тучи сгущаются". No village art, no "Площадь" title, no gear. Conventional small Wi-Fi status icon upper-right, with tooltip CLOSED. No ornaments, extra sidebars, demo labels, browser chrome or device frame.
EXACTLY TEN existing portraits keep their original ring positions and faces. ADD a small crisp circular numbered seat badge overlapping the UPPER LEFT edge of EACH portrait, neutral dark/ivory style, about26px diameter, without hiding faces or skulls. Numbers are unique and permanent seats clockwise from top: 1 Алексей (Вы), 2 Мария, 3 Ворон (Мёртв), 4 Лиса, 5 Иван, 6 Тень (Мёртв), 7 Ольга, 8 Север, 9 Мира, 10 Филин. These are seat numbers, never vote counts. Preserve deaths Ворон and Тень, count "Живы 8 из 10". No secret role/team information. A candidate is NOT gray or dead merely because nominated.
Bottom-left keep neutral "Роль и способность" and "Заметки". Right calm rounded chat remains with tabs "Общий"/"Личные"/"Журнал" and labeled input. System messages have NO participant author labels.
CUSTOM RULE: nominations are collected FIRST, then one candidate at a time is voted on by EVERY eligible player SIMULTANEOUSLY. Candidates go in ASCENDING SEAT NUMBER, not by cycling through individual voters. Each voter has ONE vote for the ENTIRE round and cannot vote for a second candidate. No raised/lowered hands, no clockwise per-voter counting, no "Следующий голос", no current-voter glow. Nobody's role is revealed.
The three nominated candidates are seat1 Алексей, seat4 Лиса, seat5 Иван. Display ALL THREE nominated candidates as a compact tidy list IN THE EMPTY CENTER of the circle, not in upper-left sidebar or only in chat. This central area may use3 understated rows on one calm surface, max400px wide around x370..780 y420..660, readable18px text, modest row spacing. Use seat numbers and names. Keep all outer portraits and controls unobstructed. One row can carry the active state by outline plus text, never by color alone. STATE3: next candidate seat5 Иван is CURRENT. Earlier seat1 Алексей got2 votes, seat4 Лиса got1 vote. The current user Алексей has cast their ONE vote for seat4 Лиса; it is final for this round.
Header "День 2 · Голосование". Central heading "Голосование за казнь", small "Кандидат 3 из 3". The full center list:
"№1 · Алексей" status "2 голоса".
"№4 · Лиса" status "1 голос · ваш выбор" with a small check beside text.
"№5 · Иван" outlined active row status "Голосуем сейчас".
Small rule below "Один голос на весь круг."
Bottom-right neutral DISABLED button "Голос уже использован". Above it a clearly readable status "Ваш голос за №4 · Лису". No ability to vote again, undo, change choice, raise/lower hand or activate a different candidate. Other eligible voters who have not voted can still vote for Иван in their own UI.
Right chat small system events "Голосование за №4 завершено: 1 голос.", "Голосуем за №5 · Ивана." Keep candidate5 alive and normal, no execution yet.
```

## Итог всего круга

```text
Use case: ui-mockup. EDIT the attached accepted Russian desktop player screenshot into the updated custom nomination/voting design explicitly requested by the user. ONE full-size landscape screenshot, original 1568x1003 proportions.
PRESERVE the calm dark matte plum and ivory styling, clean Golos-style sans-serif UI, serif ONLY in clocktower wordmark, top navigation "Играть"/"Правила", account А far right, room "Вечер во Вранском Лесу", scenario "Тучи сгущаются". No village art, no "Площадь" title, no gear. Conventional small Wi-Fi status icon upper-right, with tooltip CLOSED. No ornaments, extra sidebars, demo labels, browser chrome or device frame.
EXACTLY TEN existing portraits keep their original ring positions and faces. ADD a small crisp circular numbered seat badge overlapping the UPPER LEFT edge of EACH portrait, neutral dark/ivory style, about26px diameter, without hiding faces or skulls. Numbers are unique and permanent seats clockwise from top: 1 Алексей (Вы), 2 Мария, 3 Ворон (Мёртв), 4 Лиса, 5 Иван, 6 Тень (Мёртв), 7 Ольга, 8 Север, 9 Мира, 10 Филин. These are seat numbers, never vote counts. Preserve deaths Ворон and Тень, count "Живы 8 из 10". No secret role/team information. A candidate is NOT gray or dead merely because nominated.
Bottom-left keep neutral "Роль и способность" and "Заметки". Right calm rounded chat remains with tabs "Общий"/"Личные"/"Журнал" and labeled input. System messages have NO participant author labels.
CUSTOM RULE: nominations are collected FIRST, then one candidate at a time is voted on by EVERY eligible player SIMULTANEOUSLY. Candidates go in ASCENDING SEAT NUMBER, not by cycling through individual voters. Each voter has ONE vote for the ENTIRE round and cannot vote for a second candidate. No raised/lowered hands, no clockwise per-voter counting, no "Следующий голос", no current-voter glow. Nobody's role is revealed.
The three nominated candidates are seat1 Алексей, seat4 Лиса, seat5 Иван. Display ALL THREE nominated candidates as a compact tidy list IN THE EMPTY CENTER of the circle, not in upper-left sidebar or only in chat. This central area may use3 understated rows on one calm surface, max400px wide around x370..780 y420..660, readable18px text, modest row spacing. Use seat numbers and names. Keep all outer portraits and controls unobstructed. One row can carry the active state by outline plus text, never by color alone. STATE4: all3 candidate vote windows are complete. Each of the8 living players used exactly1 round vote: Алексей got2, Лиса got1, Иван got5, total8. The two dead players did not vote in this example. Nomination collection is CLOSED; do not invite more nominations now.
Header phase "День 2 · Итоги голосования". Center heading "Голосование завершено". Center list:
"№1 · Алексей" status "2 голоса".
"№4 · Лиса" status "1 голос · ваш выбор".
"№5 · Иван" status "5 голосов" with a restrained lead outline.
Below list statement "№5 · Иван под угрозой казни" and quieter "Круг завершён. Ожидаем решения Рассказчика."
No declaration of death yet; count stays8 living and Иван portrait stays alive. No role revelation. No new primary button. Bottom-right quiet NONINTERACTIVE status "Ваш голос за №4 · Лису". Role/ability and notes still visible.
Right chat system events "Голосование за №5 завершено: 5 голосов.", "Круг голосования завершён." No fake participant attribution. No "Номинации ещё открыты", no hand controls or per-voter progression. Display only the final ranked results by seat order; do not add percentages or an extra bar chart.
```

## spent

```text
Use case: ui-mockup. Apply a strictly targeted cleanup to this Russian numbered player screenshot, preserving the whole composition, all TEN portrait faces and positions, unique seat numbers1 through10, labels, dark plum/ivory styling, main central list, and control geometry unless explicitly changed below. Under each portrait keep ONLY the player's NAME. REMOVE "Вы" below Алексей and REMOVE "Мёртв" below Ворон and Тень. No other statuses, chips, counts or phrases under portraits. Keep numbered badges, grayscale dead portraits and tiny skulls intact. No "Кандидат", "За", "Под угрозой казни" or "Ваш голос" under icons. Status and results belong in center / bottom toolbar. Do not insert any replacement words under portraits. This is ongoing candidate3of3 voting: preserve central active row №5 Иван, prior №1 Алексей2 votes, №4 Лиса1 vote with user's choice, rule1vote per round, bottom disabled "Голос уже использован" and "Ваш голос за №4 · Лису". No other content changes. Single complete same-size screenshot.
```

## result

```text
Use case: ui-mockup. Apply a strictly targeted cleanup to this Russian numbered player screenshot, preserving the whole composition, all TEN portrait faces and positions, unique seat numbers1 through10, labels, dark plum/ivory styling, main central list, and control geometry unless explicitly changed below. Under each portrait keep ONLY the player's NAME. REMOVE "Вы" below Алексей and REMOVE "Мёртв" below Ворон and Тень. No other statuses, chips, counts or phrases under portraits. Keep numbered badges, grayscale dead portraits and tiny skulls intact. No "Кандидат", "За", "Под угрозой казни" or "Ваш голос" under icons. Status and results belong in center / bottom toolbar. Do not insert any replacement words under portraits. This is final result state. Preserve rows №1 Алексей2 votes, №4 Лиса1 vote / ваш выбор, №5 Иван5 votes, border on leading row. Replace center heading "Голосование завершено" with "Итоги голосования". DELETE the dramatic line "№5 · Иван под угрозой казни" entirely. In its place use restrained plain text "Больше всего голосов: №5 · Иван". Below can remain just "Круг завершён." Delete "Ожидаем решения Рассказчика." No dramatic phrases or status under portraits.
Fix bottom toolbar alignment: move quiet NONINTERACTIVE text "Ваш голос за №4 · Лису" from bottom of chat to bottom-right of PLAY AREA around x750..1040 y920, with no framed input appearance. Chat composer returns to normal bottom of chat y890..945, label "Сообщение" and input "Написать в общий чат…" with send icon. No extra vote status below chat. Keep left bottom neutral role/ability and notes buttons. All8 living remain alive, no skull for Иван. Single complete same-size screenshot.
```
