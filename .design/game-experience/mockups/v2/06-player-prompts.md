# Экран игрока: промпты

Дата: **19 ноября 2026 года**. Инструмент: встроенный `image_gen`.
Изображения для обсуждения композиции, без реализации приложения.
Английский текст ниже сохранён как точный вход генератора.
Два выбранных пользователем результата сохранены из приложений к сообщению:
`06-player-game.png` и `06-player-ability.png`.

## Первоначальный набросок

```text
Use case: ui-mockup.
Create ONE polished high fidelity desktop website SCREENSHOT for the Russian social deduction game "Кровь на часовой башне". Landscape 1600 by 1000 composition. This is a substantially calmer redesign of the player game screen. Input image 1 is the OLD crowded player screenshot: reuse only its gameplay meaning, ten participant names and public death state; redesign its layout. Input image 2 is the current calm room catalog style reference: match its matte dark plum charcoal, warm ivory text, rounded quiet controls, restrained burgundy, simple clocktower logo and two-line serif wordmark. Do not recreate the old crowded left sidebar.
Screenshot requirements: actual flat product UI edge to edge, no monitor, no browser chrome, no captions or presentation labels. Crisp correct Russian typography, Golos Text-style modern sans for all interface text; Cormorant Garamond-style serif ONLY in logo. Strong legibility, generous air, restrained borders, no shiny metallic frames.

HEADER: slim 80px strip, clocktower line logo and two-line "Кровь на / часовой башне" at left, navigation "Играть" and "Правила", round account avatar "А" at far right. One subtle divider.
Below header a compact game context row with left title "Вечер во Вранском Лесу", beneath it quiet small "Тучи сгущаются". To its right or centered text "День 2 · Номинации" with small sun icon. Right small text "На связи" with green dot and neutral settings icon button. This context is NOT a large bordered card.

MAIN: TWO columns only. Broad uncluttered play area from x48 to x1160, right CHAT from x1200 to x1552 about 350px wide. NO LEFT SIDEBAR. Chat occupies main height and has a quiet slightly lighter plum surface and 24px corners. Play area mostly dark open space, not another card within card.

PLAY AREA: a spacious oval ring of exactly TEN round human portrait avatars, ~70px diameter, each with a simple readable Russian name below. Avatar style tasteful photographic medieval portraits, only a fine neutral border, no ornate frames. Use these names clockwise from top: "Алексей" (small secondary "Вы"), "Мария", "Ворон" (grayscale portrait plus tiny skull AND text "Мёртв"), "Лиса", "Иван", "Тень" (grayscale portrait plus tiny skull AND text "Мёртв"), "Ольга", "Север", "Мира", "Филин". Eight living plus two dead. No other roles or alignments anywhere on participants. Oval ring fits in play area's x120..1080 and y270..765 with all participants separated, no portrait touches another or text. In the ring interior, only a very subtle desaturated dusk village square with clocktower and small well, softly vignetted and fading into background; maximum 15% visual prominence. It adds atmosphere, not a bright detailed illustration. Ring avatars and labels must dominate over village. NO extra central dashboard or statistics.
Above ring near left quiet label "Площадь", and to its right quiet "Живы 8 из 10".
BELOW RING a slim stable action row y850..910: left two compact NEUTRAL rounded outlined buttons "Моя роль" with tiny card icon and "Заметки" with tiny pen icon. Main primary button at right of play area "Номинировать", solid muted burgundy #922D43, ivory text, ~220 by 48px. Exactly one prominent action in the play area. No large displayed role card, no displayed notes textarea, no "Заявить о роли", no repeated rules button.

CHAT: top tabs on one row "Общий" (active underline), "Личные", "Журнал". No colored tab fills. Inside quiet timestamp centered "Начался второй день". Show three clean text messages with small sender and subdued time, NO big avatar portraits and NO large bubble backgrounds:
"Мария  10:24" then "Предлагаю сначала обсудить ночь."
"Ворон  10:25" then "У кого есть новая информация?"
"Алексей  10:26" then "Давайте по очереди."
Leave generous vertical free space below these messages. Bottom pinned composer: persistent small label "Сообщение", rounded neutral input with placeholder "Написать в общий чат…" and small neutral outlined paper-plane send button. Composer separate from main nomination button; no second burgundy primary.
Style colors candidates: background #17151B, chat surface #211D26, primary text #EEE3CD, secondary #B9B3B9. Burgundy only nomination primary; green only public connection dot; portraits never have secret role or alignment cues. Friendly round geometry 20-24px radius for surfaces, pills for controls. Use whitespace rather than nested rectangles. Make the entire screen visibly far less cluttered than the old screenshot, preserve the atmospheric game identity.
Output ONE single coherent screenshot.
```

## Уточнение после обратной связи

```text
Use case: ui-mockup. EDIT this desktop Russian game screenshot in response to user feedback. Keep the full 1600x1000 landscape screenshot proportions, simple clocktower logo, top header nav "Играть" / "Правила", right avatar А, calm dark plum palette, all ten portraits, clockwise seating, exact names, two publicly dead players Ворон and Тень, readable chat panel and message text, round buttons. Make exactly these corrections:
1. REMOVE ALL village/square artwork from inside the participant ring. No tower, well, buildings, ground, trees, illustration, blur or faint scenery remains. Replace with the same completely plain matte dark plum background as the rest of the player area. KEEP all ten participant portraits with names in the ring. Empty quiet center is intentional.
2. REMOVE the heading "Площадь" and its vertical divider. Keep ONLY small subdued "Живы 8 из 10" above the player circle.
3. REMOVE the settings gear icon at upper right and the divider right before it. Do not replace it with another menu or icon. The context row ends with a small green dot and "На связи".
4. Change the bottom-left button "Моя роль" to "Роль и способность". Widen that button naturally to about 250px and move adjacent "Заметки" button to keep a 16px gap. The role button remains a neutral outlined rounded button with small card icon. No actual role name is revealed by default. "Номинировать" remains the sole burgundy primary action.
5. The room title "Вечер во Вранском Лесу" should use the same clean sans-serif as interface headings, not serif. Serif remains only in wordmark. Remove unnecessary decorative dividers in the context row. Keep the phase "День 2 · Номинации", small sun, subtitle "Тучи сгущаются".
Preserve all other composition and copy. Single full-size screenshot, no annotations, presentation labels, browser or device frame. Exactly ten participants; 8 living and 2 dead. All hidden information stays hidden.
```

## Приватный ночной выбор

```text
Use case: ui-mockup.
EDIT input image 1, the calm player game screenshot, to show a PRIVATE NIGHT ABILITY SELECTION state for the same player, with the role "Смотритель воронов". Input image 2 is ONLY a style reference for the raven illustration / personal role token, NOT its full-page composition.
Keep the desktop landscape 1600x1000 proportions, dark matte plum and ivory product design, clocktower logo, top nav "Играть", "Правила", rightmost avatar А. Keep no scenery, no plaza, no gear icon. The normal ten-player ring is dimmed behind a focused centered dialog. Public player markers MUST NOT reveal tonight's deaths, private targets, roles or alignments. Do NOT publicly gray out Алексей or change public death counters. Public counts can simply be covered by dialog. Whole background inert and subdued.
Change context row phase to "Ночь 3" with a small moon, keep room title and "На связи". Hide public nomination button during night. Quiet background chat, if visible, shows old daytime messages only with disabled composer and short text "Общий чат доступен днём". Do not show a publicly visible ability prompt, result, or public death message.

MAIN DIALOG: centered approx x440..1160 y190..870, width around720, tall enough for comfortable copy and controls. Dark opaque lighter plum surface #211D26, rounded 24px corners, subtle border. No full-size parchment card; use compact personal role identity at top with ~64px blue raven round token, title "Смотритель воронов", quiet subtitle "Горожанин". Small close X in generous hit zone at top right.
Below, concise readable ability description: "Если вы умираете ночью, выберите игрока и узнайте его роль."
Then a clearly separated section heading "Ваш ночной выбор".
Instruction text exactly: "Выберите игрока, чью роль хотите узнать."
A small neutral helper line "Можно выбрать живого или мёртвого игрока."
Show a labeled compact closed dropdown: visible label "Игрок", selected value "Мария", neutral downward chevron on right. It is a standard readable wide select control, 48px tall, NOT a giant avatar picker. Do NOT display Мария's role or alignment. Selecting an eligible target has no public effect.
Then the single prominent full-width burgundy rounded button "Подтвердить выбор". Under it a subtle lock icon and text "Выбор и ответ видите только вы".
There is no "Я готов", no "Номинировать", no ability cooldown counter, no spurious mana/resource, no role reveal for another player.
This illustrates a server-issued private night prompt after the role's trigger, not a generic always-usable action. Make ability timing and the next concrete step understandable from a static screenshot. Exact clean Cyrillic and coherent style. ONE complete app screenshot, no diagrams, no annotation arrows, no device frame.
```
