# Вместимость центральной области: промпты

Дата: **19 ноября 2026 года**. Встроенный `image_gen`.
Запрос пользователя: пять и более номинантов не перекрывают участников.
Показаны два разных набора демонстрационных данных: пять и восемь номинантов.

## Пять номинантов: компактный список

```text
Use case: ui-mockup. EDIT this Russian numbered game screenshot to solve central nominee-list OVERFLOW. This is a polished practical interface screenshot, not concept art. Preserve overall1568x1003 screenshot, dark matte plum, readable ivory sans-serif type, serif only in wordmark, account/header, conventional Wi-Fi icon, room context, right chat, plain background and bottom role/ability and notes controls.
PRESERVE all TEN existing outer player portraits at the SAME locations and sizes; do not move, cover or shrink them to make room. Clockwise seat1 Алексей,2 Мария,3 Ворон,4 Лиса,5 Иван,6 Тень,7 Ольга,8 Север,9 Мира,10 Филин. Exactly one badge with each seat number1..10. Under EACH portrait retain ONLY its NAME; remove Вы, Мёртв, За, Кандидат, Ваш голос and all extra status words or chips. Dead Ворон and Тень retain grayscale portrait and small skull only. "Живы 8 из 10" stays above circle. No village art, giant center headings, sidebars, gear or dramatic statuses.
CRITICAL LAYOUT: The center is a finite SAFE AREA. All central nominee content MUST be contained inside ONE compact panel approx x385..775 y420..665 (max390px wide, max245px tall), entirely inside the open circle with at least24px visual clearance to all outer portraits/names. NOTHING extends outside this panel or overlaps a player. Use a quiet dark surface, generous but economical12px internal padding,16px main row font,32px row height. Full-width candidate rows are text content, not large character cards; do not repeat portraits in center. Header maximum2 modest lines. A central list NEVER grows taller as nominees increase; only its INTERNAL CONTENT SCROLLS. No outerpage scrollbars. No entire scrollable screen or new sidebar. The main vote action remains in the fixed bottom-right toolbar, outside the list.
One vote for one candidate per full round; candidate windows go by ASCENDING seat number and EVERY eligible voter can vote simultaneously in the current window. No per-voter queue, hand controls, clockwise counting or next-voter labels. No rules or roles revealed from hidden state.STATE: collecting nominations. Phase "День 2 · Номинации". Center compact header "Номинированы · 5". Show exactly FIVE simple equally spaced rows: "№1 · Алексей", "№2 · Мария", "№4 · Лиса", "№5 · Иван", "№7 · Ольга". All5 rows fully fit INSIDE the fixed245px-tall safe panel with no overlap with portraits. No per-row subtitles, no vote counts before voting, no big heading outside panel. One short footer inside panel "Голосование по номерам мест". No scrollbar necessary with5 rows. Do not put nominee history in the upper-left or below portraits.
Bottom-right neutral disabled "Номинировать" with small helper "Вы уже номинировали сегодня". No start-round control for ordinary user. Right chat can retain ordinary existing messages; avoid a huge nomination event list. One clean full screenshot, demonstrate the real5-candidate maximum static list capacity without clutter.
```

## Восемь номинантов: прокрутка внутри

```text
Use case: ui-mockup. EDIT this Russian numbered game screenshot to solve central nominee-list OVERFLOW. This is a polished practical interface screenshot, not concept art. Preserve overall1568x1003 screenshot, dark matte plum, readable ivory sans-serif type, serif only in wordmark, account/header, conventional Wi-Fi icon, room context, right chat, plain background and bottom role/ability and notes controls.
PRESERVE all TEN existing outer player portraits at the SAME locations and sizes; do not move, cover or shrink them to make room. Clockwise seat1 Алексей,2 Мария,3 Ворон,4 Лиса,5 Иван,6 Тень,7 Ольга,8 Север,9 Мира,10 Филин. Exactly one badge with each seat number1..10. Under EACH portrait retain ONLY its NAME; remove Вы, Мёртв, За, Кандидат, Ваш голос and all extra status words or chips. Dead Ворон and Тень retain grayscale portrait and small skull only. "Живы 8 из 10" stays above circle. No village art, giant center headings, sidebars, gear or dramatic statuses.
CRITICAL LAYOUT: The center is a finite SAFE AREA. All central nominee content MUST be contained inside ONE compact panel approx x385..775 y420..665 (max390px wide, max245px tall), entirely inside the open circle with at least24px visual clearance to all outer portraits/names. NOTHING extends outside this panel or overlaps a player. Use a quiet dark surface, generous but economical12px internal padding,16px main row font,32px row height. Full-width candidate rows are text content, not large character cards; do not repeat portraits in center. Header maximum2 modest lines. A central list NEVER grows taller as nominees increase; only its INTERNAL CONTENT SCROLLS. No outerpage scrollbars. No entire scrollable screen or new sidebar. The main vote action remains in the fixed bottom-right toolbar, outside the list.
One vote for one candidate per full round; candidate windows go by ASCENDING seat number and EVERY eligible voter can vote simultaneously in the current window. No per-voter queue, hand controls, clockwise counting or next-voter labels. No rules or roles revealed from hidden state.STATE:8 living nominees1,2,4,5,7,8,9,10; candidate №4 Лиса is now voting, the third of8. Phase "День 2 · Голосование".
The center panel stays EXACTLY the same max390x245px size and position. Small fixed header first line "Номинанты · 8" with right text "3 из 8"; second line "Голосуем за №4 · Лису", readable18px, NOT a giant headline. Header remains visible above the INTERNAL scroller.
Inside fixed viewport show5 compact rows with names on left and short statuses on right: "№1 · Алексей" / "1 голос"; "№2 · Мария" / "1 голос"; "№4 · Лиса" / "Сейчас" (subtle outline plus text); "№5 · Иван" / "Далее"; "№7 · Ольга" / "Ожидает". Show JUST a narrow16px peek of the next №8 row at lower list clipping edge and a visible thin internal vertical scrollbar on right, clearly communicating additional offscreen nominees. The remaining nominees8 Север,9 Мира,10 Филин are below in scroll content, not squeezed into the safe area. NEVER put all8 full rows on screen. The fixed panel clips its overflow. All10 outer portraits and their names stay entirely unobstructed, including Алексей above and Ольга/Тень/Иван below.
Bottom-right one burgundy primary button "Голосовать за №4". Small status directly above button "Один голос на весь круг". Current user Алексей has not voted yet. No "Поднять руку" or per-voter controls. Main action visible even when nominee list scrolls. Right chat unchanged or concise system line "Голосуем за №4 · Лису", no sidebar nominee list.
Do not display "Под угрозой казни" anywhere. ONE complete screenshot demonstrating internal scrolling without expanding into portraits.
```

## Уточнение: five

```text
Use case: ui-mockup. Strict cleanup edit of this Russian numbered nomination screenshot. Preserve ALL10 outer portraits, number badges1..10, names, deaths indicated only by skulls/grayscale, header, room, right chat surface, role/notes controls, and plain background.
CRITICAL: the center panel is TOO TALL and approaches badge5. Compact ONLY that panel. Its exact target bounding rectangle is x405..740, y420..650, width335px height230px; the BOTTOM MUST END at650 leaving at least26px clearance before seat5 badge upper edge about676. Do NOT move any outer portraits or numbers. Use inside padding12px, heading20px, FIVE rows32px high. Header "Номинанты · 5". Rows exactly "№1 · Алексей", "№2 · Мария", "№4 · Лиса", "№5 · Иван", "№7 · Ольга". Remove the footer "Голосование по номерам мест" entirely; the surrounding context already establishes phase. No extra header separators or oversized row padding. All5 rows fit fully in230px, with readable16px row text. Central panel never overlaps or touches a numbered portrait, name or badge.
Fix chat content: this is collecting nominations, so REMOVE the three contradictory system lines saying nominations closed / voting completed / voting now. Keep ONLY normal existing authored messages: Мария10:24 "Предлагаю сначала обсудить ночь.", Ворон10:25 "У кого есть новая информация?", Алексей10:26 "Давайте по очереди.". Keep chat composer.
Bottom-right disabled "Номинировать" should be one standard neutral rounded button WITHOUT checkbox icon or enclosing second card. Put small plain helper "Вы уже номинировали сегодня" ABOVE button, not enclosed below it. Keep button and helper in normal bottom toolbar positions.
No other changes. ONE full screenshot, same1568x1003 resolution. No tiny typography or decorative additions.
```

## Уточнение: eight

```text
Use case: ui-mockup. Make only TWO small corrections to this Russian eight-nominee scrolling screenshot, preserving all other content exactly.
1. Move the entire compact center panel UP by20px, leaving its width, height, internal clipping, sticky header, scroll thumb, visible5 rows and partial next row unchanged. Its bottom must be at approximately650px, with at least26px clear space before the upper edge of seat5 number badge. Do not move any portraits, name labels, number badges or bottom controls. Do not expand the panel or reveal all8 rows. No overlap.
2. Correct top chat SYSTEM EVENTS to match the central tally. Show exactly "Номинации закрыты.", "№1 · Алексей — 1 голос.", "№2 · Мария — 1 голос.", "Голосуем за №4 · Лису.". Remove the incorrect "Голосование за №1 завершено: 2 голоса." line. Preserve ordinary authored messages below if room. Center first2 candidates each have1 vote, currentcandidate4 Лиса, thirdof8. All must match.
Keep names-only labels under portraits, skulls only for dead, permanent seat numbers, fixed burgundy bottom "Голосовать за №4", rule "Один голос на весь круг". ONE full same-size screenshot. No other changes.
```

## Голосование: безопасная область и четыре строки

```text
Use case: ui-mockup. Edit ONLY the center nominee panel of this Russian player screenshot. Preserve the entire rest of screenshot PIXEL FOR PIXEL: all ten numbered portraits and names, header, chat including corrected1-vote system events, and bottom voting button.
The current panel begins too high beside the outer player names Филин and Мария. Give those names a REAL CLEAR GAP: the center panel must start at y425 or lower and end at y650 or higher, a MAXIMUM225px HEIGHT. Target rectangle x410..730, y425..650, width320, height225. Do NOT move or hide or cover any player name, number badge or portrait. ALL central elements stay inside this rectangle.
Keep header two compact lines: first "Номинанты · 8" with right "3 из 8"; second "Голосуем за №4 · Лису". Use readable16px text. Header area max50px tall.
The internally scrollable list viewport is SHORTER: show exactly FOUR complete32px rows, plus ONLY a thin12px clipped peek of the FIFTH row at bottom. Full rows:
"№1 · Алексей" / "1 голос"
"№2 · Мария" / "1 голос"
"№4 · Лиса" / "Сейчас" with subtle active outline
"№5 · Иван" / "Далее"
At lower clipping edge show just partial next "№7 · Ольга". Other nominees8 Север,9 Мира,10 Филин are hidden below in internal scroll content. Keep a visible slim scrollbar INSIDE the panel. Do NOT show five full rows, do NOT expand the panel. Scrollbar and clipped peek make it clear more nominees exist.
No headings or footer outside the panel. No giant text, no extra statuses under icons. Names Мария and Филин ABOVE panel and badge5 BELOW panel must each have clear uncovered space. Fixed bottom "Голосовать за №4" remains unchanged and accessible. ONE complete screenshot, original1568x1003.
```
