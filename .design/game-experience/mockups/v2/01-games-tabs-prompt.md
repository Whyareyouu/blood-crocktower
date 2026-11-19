# Каталог: скругления, статусы и разделение вкладок

Дата: **19 ноября 2026 года**. Инструмент: встроенный `image_gen`.
Исходное изображение — [предыдущий набросок](01-games.png).
Результаты: [«Играть»](01-games-play.png) и [«Смотреть»](02-games-watch.png).
Английский текст ниже сохранён дословно как вход генератора.

## Промежуточное уточнение оформления

Этот проход использован только как исходное изображение для следующих двух
редактирований. Смешанный список комнат из него не является итоговым концептом.

```text
Use case: ui-mockup. EDIT the supplied image, which is the current desktop room-browser concept for the Russian board-game website "Кровь на часовой башне". Make only the following requested refinements. Preserve the overall composition, dark matte plum-charcoal palette, warm ivory text, simple logo and two-line serif wordmark, rightmost round account avatar, typography, whitespace, five room names with their scenario subtitles, aligned table columns and overall landscape screenshot proportions. No added scenes, artwork, promotional content or decorative fantasy effects.

1. HEADER LABELS: replace the selected top navigation label "Текущие игры" with exactly "Играть". Replace the next top navigation label "Правила игры" with exactly "Правила". Keep the selected underline short and aligned to the new text. There must be only these two top navigation links. Keep the account avatar "А" and chevron at the far right.
2. REMOVE the "Фильтры" button and its sliders icon completely. Expand the existing search input horizontally into the freed space. Toolbar contains only the search with placeholder "Название комнаты" and, at the far right, "＋ Создать лобби". Keep tabs "Играть" / "Смотреть" above this toolbar; "Играть" is active in the body.
3. ROUNDER GEOMETRY similar to the soft pill controls of Polemica: search field and Create lobby button get generous rounded ends, about a 24px radius for their ~48px height. Join buttons get rounded ends, about 20px radius for their ~40px height. The table's shared broad surface gets about 24px outer corner radius. Shapes are soft and mature, no sharp rectangular corners, no gloss or thick strokes. Keep neutral input/button outlines subtle and consistent. Create remains flat muted burgundy #922D43 with warm ivory text.
4. COLORED ROOM STATUS PILLS: all room statuses are compact rounded pills with a tiny leading colored dot and readable text. Color is confined to these pills, never entire rows. Keep restrained desaturated dark fills and bright legible text, never neon or glowing.
- "Набор игроков": muted dark green fill #172C24, text and dot #91D3AC.
- "Пауза": muted dark amber fill #332A18, text and dot #E6C57D.
- "Игра идёт": muted dark blue fill #1B293C, text and dot #9FC4F1.
Status labels must be exactly these Russian strings, without extra symbols except the small decorative dot. Padding about 8px vertically and 12px horizontally. Consistent pill height about 32px.
5. Demonstrate all three status colors naturally in the five existing table rows. Keep headers "Комната", "Игроки", "Статус", "Ведение". Final action column remains without a heading. Use these EXACT rows, counts and rightmost action labels:
- "Вечер в Равенсвуде" / "Тучи сгущаются" / "8 / 12" / green "Набор игроков" / "Рассказчик" / neutral rounded outline button "Присоединиться".
- "Тайны старой башни" with its small lock / "Секты и Вистерии" / "10 / 15" / green "Набор игроков" / "Автоматически" / neutral rounded outline button "Присоединиться".
- "Ночная смена" / "Тучи сгущаются" / "5 / 8" / amber "Пауза" / "Автоматически" / passive muted text "Игра началась", NOT a join button.
- "По пятницам" / "Восход кровавой луны" / "7 / 10" / blue "Игра идёт" / "Рассказчик" / passive muted text "Игра началась", NOT a join button.
- "Совет горожан" / "Тучи сгущаются" / "12 / 12" / green "Набор игроков" / "Рассказчик" / passive muted text "Мест нет", NOT a join button.
The fifth room is still waiting to start but full; occupancy is separate from phase. A paused or running match cannot be joined as a player. Maintain crisp and correctly spelled Cyrillic text in all columns.
6. Keep only the small "5 комнат" count below the table. NO bottom link "Как проходит игра", no repeated Rules link, no extra footer; rules are accessed from the header.
Output ONE polished flat desktop website screenshot. Preserve the original calm atmosphere and the 1600x1000 landscape aspect ratio. No browser chrome, monitor frame, presentation labels or callouts.
```

## Итоговая вкладка «Играть»

Учтены исключение начавшихся партий и неактивная кнопка «Присоединиться»
в полном лобби, без надписи «Мест нет».

```text
Use case: ui-mockup. EDIT the supplied Russian room-browser concept. Preserve the existing screenshot's overall layout, matte dark background, exact soft rounded search and button geometry, wide rounded table surface, serif two-line wordmark and clocktower, rightmost round account avatar, readable typography, table column alignment and roomy spacing. Header navigation stays exactly "Играть" (selected) and "Правила". NO filters and NO bottom "Как проходит игра" or Rules link. Toolbar contains only expanded search "Название комнаты" and burgundy rounded "＋ Создать лобби". Color status pills keep readable label plus tiny dot: "Набор игроков" green (#91D3AC on #172C24), "Пауза" amber (#E6C57D on #332A18), "Игра идёт" blue (#9FC4F1 on #1B293C). Never put "Присоединиться" on a started match.
This correction is about separating room lifecycle between the two body tabs. A match that already started MUST NOT appear in the body tab "Играть". All started matches, including paused matches, belong ONLY to body tab "Смотреть". Table header stays "Комната", "Игроки", "Статус", "Ведение", with no title for rightmost action column. No extra annotations, explanations, banners, illustrations, device frames, footer or large page title. Exact Russian spelling. Single polished desktop screenshot, landscape 1600x1000 aspect ratio.
Show the "Играть" BODY tab active in bright ivory with short underline; "Смотреть" inactive. Display EXACTLY THREE waiting-room rows, all green "Набор игроков":
1. "Вечер в Равенсвуде" / subtitle "Тучи сгущаются" / players "8 / 12" / green status "Набор игроков" / mode "Рассказчик" / rounded neutral outline button "Присоединиться".
2. "Тайны старой башни" with its small lock / subtitle "Секты и Вистерии" / players "10 / 15" / green status "Набор игроков" / mode "Автоматически" / rounded neutral outline button "Присоединиться".
3. "Совет горожан" / subtitle "Тучи сгущаются" / players "12 / 12" / green status "Набор игроков" / mode "Рассказчик" / a DISABLED rounded outline button with the exact same label "Присоединиться" as the other rows. It must remain visibly a button of the same size and rounded shape, but with muted gray text, subdued neutral border and flat dark fill to communicate disabled. Do not replace this button with plain text. Do not add "Мест нет" anywhere. The visible "12 / 12" player count already explains why it is disabled. This lobby has not started but is full.
REMOVE "Ночная смена" and "По пятницам" entirely from this screenshot, because these two matches have already started. No blue or amber statuses on this PLAY tab. Shrink the shared table surface vertically to fit just these three rows at the same comfortable row height; do not leave empty rows. Below table show exactly "3 комнаты". Preserve the rest of the screen.
```

## Итоговая вкладка «Смотреть»

```text
Use case: ui-mockup. EDIT the supplied Russian room-browser concept. Preserve the existing screenshot's overall layout, matte dark background, exact soft rounded search and button geometry, wide rounded table surface, serif two-line wordmark and clocktower, rightmost round account avatar, readable typography, table column alignment and roomy spacing. Header navigation stays exactly "Играть" (selected) and "Правила". NO filters and NO bottom "Как проходит игра" or Rules link. Toolbar contains only expanded search "Название комнаты" and burgundy rounded "＋ Создать лобби". Color status pills keep readable label plus tiny dot: "Набор игроков" green (#91D3AC on #172C24), "Пауза" amber (#E6C57D on #332A18), "Игра идёт" blue (#9FC4F1 on #1B293C). Never put "Присоединиться" on a started match.
This correction is about separating room lifecycle between the two body tabs. A match that already started MUST NOT appear in the body tab "Играть". All started matches, including paused matches, belong ONLY to body tab "Смотреть". Table header stays "Комната", "Игроки", "Статус", "Ведение", with no title for rightmost action column. No extra annotations, explanations, banners, illustrations, device frames, footer or large page title. Exact Russian spelling. Single polished desktop screenshot, landscape 1600x1000 aspect ratio.
Show the "Смотреть" BODY tab active in bright ivory with short underline; body tab "Играть" inactive. Header nav "Играть" still selected because this is the parent section.
Display EXACTLY TWO rows for started matches:
1. "Ночная смена" / subtitle "Тучи сгущаются" / players "5 / 8" / amber status pill "Пауза" / mode "Автоматически" / rounded neutral outline button "Смотреть".
2. "По пятницам" / subtitle "Восход кровавой луны" / players "7 / 10" / blue status pill "Игра идёт" / mode "Рассказчик" / rounded neutral outline button "Смотреть".
REMOVE the other three waiting-room rows entirely from this screenshot. No green "Набор игроков" pills in this WATCH tab. Do not show "Присоединиться", "Мест нет" or "Игра началась" actions. Shrink the shared table surface vertically to fit exactly two rows at the same comfortable row height, no empty rows. Below table show exactly "2 игры". Preserve the rest of the screen.
```
