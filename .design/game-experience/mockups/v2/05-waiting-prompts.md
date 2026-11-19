# Экран 05 · Исходные промпты

После утверждения кадр хоста отредактирован встроенным `image_gen`:
нижние кнопки подняты и приведены к общей высоте и горизонтальной оси.
Требование точного совпадения с осью поля чата закреплено в описании экрана.

Дата: **19 ноября 2026 года**. Режим: встроенный `image_gen`, навык `imagegen`.
Изображения — статичные дизайн-макеты, приложение не изменено.

Референс первого кадра: [утверждённый экран игрока с номерами](06-player-nominees-five.png).
Второй и третий кадры получены последовательным редактированием предыдущего.
Полные тексты сохранены на языке обращения к генератору; подписи интерфейса — русские.


## Игрок до готовности

Результат: [05-waiting-player.png](05-waiting-player.png).

```text
Use case: ui-mockup. Edit the provided Russian game screenshot into screen 05, the PRE-GAME WAITING LOBBY, ordinary PLAYER NOT YET READY. This is a precise continuity edit of the accepted screen 06. Keep its exact full landscape proportions (~1568x1003), framing, header, wordmark, typography, dark matte plum background, ivory text, rounded chat panel, ten circular portrait positions, portrait identities and clockwise numbers. Output ONE complete high-fidelity app screenshot, no browser/device frame, no annotations.

Keep header clocktower + "Кровь на часовой башне", tabs "Играть" and "Правила", right account А and chevron. Keep context title "Вечер во Вранском Лесу" and subtitle "Тучи сгущаются". Replace the sun/day/nomination phase with small neutral ivory hourglass and text "Ожидание игроков" at same position. Keep small connection icon at far right, tooltip CLOSED.

Replace "Живы 8 из 10" with a quiet single line "Игроков 10 из 15 · Готовы 9 из 10" above ring. Exact 10 occupied portraits in ring, no empty-seat placeholders:
1 Алексей (top, current player, NOT ready);
2 Мария, 3 Ворон, 4 Лиса, 5 Иван, 6 Тень, 7 Ольга, 8 Север, 9 Мира, 10 Филин clockwise.
All are alive before game. Restore natural color to Ворон and Тень's hooded portraits. REMOVE skulls and ALL death indicators. Keep each small circular seat number at upper-left of portrait and name beneath.
For the NINE ready players 2..10, place a discreet small circular plum badge with an IVORY CHECKMARK at lower-right edge of each portrait, consistent size ~26px, thin ivory outline. NO green glowing rings. Алексей has NO checkmark. No status text under names, no extra "Вы" labels, no secret roles, no alignment cues. Only number, portrait, name and readiness check.

REMOVE the entire central nominees card, all its rows and all nomination information. Center of ring is completely empty, quiet plain dark plum, NO buildings, village, tower scenery, well, title or card.

At bottom of left play area REMOVE "Роль и способность", "Заметки", disabled "Номинировать" and its hint. Show EXACTLY ONE action: solid muted BURGUNDY rounded button #922D43 with ivory label "Готов", about 220x56, anchored bottom-right of left play area near x820..1040,y895..950. No start button for ordinary player. No other footer actions. Leave bottom-left quiet and empty.

Keep right chat at same coordinates, tabs "Общий" active underline / "Личные" / "Журнал". Replace game messages with pre-game small sender+time and readable message text, no bubbles:
"Мария  20:14" then "Всем привет!"
"Ворон  20:15" then "Я на месте, можно начинать."
"Алексей  20:15" then "Сейчас, ещё минутку."
Keep generous blank space below, bottom pinned visible label "Сообщение", input placeholder "Написать в общий чат…" and neutral outlined paper-plane button.

Palette strictly follows reference: dark plum #17151B, raised chat #211D26, ivory #EEE3CD, muted text #B9B3B9, burgundy #922D43 ONLY for main readiness button. Keep established friendly rounded geometry, readable Cyrillic, clean crisp UI. Do not add illustrated scenery, oversized waiting heading, cards, progress bars, role actions, gear menu or decorative glow.
```


## Готовый игрок

Результат: [05-waiting-ready.png](05-waiting-ready.png).

```text
Use case: ui-mockup. Make a precise MINIMAL continuity edit to the provided pre-game waiting-lobby screenshot: same ordinary player Алексей, now READY. Keep entire full-size 1568x1003 landscape screenshot, all ten avatars and names, all clockwise numbers, header, phase "Ожидание игроков", title, palette, layout, spacing and chat panel PIXEL-CONSISTENT as much as possible. Change ONLY these details:
1. Change above-ring line to "Игроков 10 из 15 · Готовы 10 из 10".
2. Add the same small ivory checkmark inside outlined dark plum circular readiness badge to lower-right edge of top portrait №1 Алексей. Now ALL TEN portraits have one readiness check badge; no other player changes.
3. Replace the bottom-right burgundy "Готов" button with a NEUTRAL dark plum outlined rounded button of EXACT same size and position labeled "Не готов". Ivory text and border, dark background, no burgundy fill. This means the player can revoke their readiness. No start button for ordinary player, no extra footer actions, no extra status text.
4. Change Алексей's most recent chat message to "Готов, можем начинать." Keep sender and timestamp, other messages and composer unchanged.
Everything else identical, especially portraits, ring empty center, no village scenery, no roles, no skulls, no extra "Вы" or per-player text labels, no host menu. Output ONE complete screenshot without annotations or device frame.
```


## Хост-игрок

Результат: [05-waiting-host.png](05-waiting-host.png).

```text
Use case: ui-mockup. Make an extremely restrained continuity edit of the provided pre-game waiting lobby screenshot. Same full landscape screenshot ~1568x1003 and same current user Алексей, now a HOST who is ALSO A PLAYER in automatic-storytelling mode. All ten players are ready and start is allowed even though max capacity is 15. Keep every portrait, number, name, ivory checkmark, empty center, header, title, hourglass, phase "Ожидание игроков", counter "Игроков 10 из 15 · Готовы 10 из 10", connection icon and chat IDENTICAL. All are alive, no role or alignment information.

Change exactly TWO parts:
1. Subtitle under room title becomes "Тучи сгущаются · Автоматическое ведение", in same small muted sans-serif style. Fit naturally within left title region without collision with phase heading.
2. Bottom action row in left play area now has TWO buttons on same baseline y905..961:
- left x62..283: neutral dark plum outlined rounded button with ivory label "Не готов", approximately 220x56.
- right x749..1040: sole primary action, solid muted burgundy #922D43 rounded button with ivory label "Начать игру", approximately 290x56.
Remove the previous solitary right-side "Не готов" by moving it to the left. Main start button occupies its old bottom-right position. Keep wide empty space between these two actions, exactly like original player screen footer. No other footer buttons or hint paragraphs. No role/ability/notes controls. No gear, settings, invitation, crown, extra badge or banner.
Keep chat messages exactly as reference and readable.
Same dark plum/ivory palette and subtle atmospheric treatment. ONE whole high-fidelity screenshot, no presentation labels, no annotations, no device frame.
```
