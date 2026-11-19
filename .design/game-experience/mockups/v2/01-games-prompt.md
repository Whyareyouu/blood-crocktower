# Промпты концепта «Текущие игры»

Дата: **19 ноября 2026 года**. Инструмент: встроенный `image_gen`.
Первый набросок подготовлен до получения референса Polemica. Выбранным результатом
для обсуждения является [уточнённый макет](01-games.png).
Английский текст ниже сохранён дословно как вход генератора.

## Первоначальный набросок

```text
Use case: ui-mockup.
Create ONE high fidelity, exceptionally refined DESKTOP WEBSITE SCREENSHOT concept, landscape 1600 x 1000 aspect ratio. Full bleed actual product UI, absolutely no monitor, perspective, browser chrome, presentation framing, annotations or explanation text. All visible text is Russian, crisp and correctly spelled.

Product: browser version of the social deduction board game "Кровь на часовой башне". Screen: "Текущие игры", a room browser for finding a game. This is a revision because the old concept was overloaded fantasy-game UI. The new direction is quiet, intelligible and typographic, a sophisticated dark editorial interface for an adult board-game community. Atmosphere from restrained serif display typography and warm ivory against near-black, not from scenery or ornaments. Think the clarity and restraint of a beautiful modern publishing or cultural institution website, with the tiniest gothic character.

Very important visual constraints: NO scenery illustration, moon, castle, fog, particles, glows, magical effects, decorative frames, gold borders, shiny buttons, gradients, banners, hero artwork, cards grid, character portraits, sidebar, stats tiles, promotional areas or multiple colored status pills. Avoid anything resembling a mobile gacha game, game launcher, fantasy shop, or casino. The room list is the main object. Background is almost uniform matte warm charcoal with a very subtle plum cast, around #17151B; main text warm light ivory #EEE3CD, secondary text readable muted warm grey #B9B3B9, row dividers very subdued charcoal. ONE flat muted burgundy fill #922D43 reserved for the Create lobby button. No other red buttons. Almost no shadows. Small consistent corner radius around 6px on inputs and the CTA.

Layout: 80px high understated header. Inside header left: a tiny simple ivory line clocktower mark and compact elegant two-line serif wordmark "Кровь на" / "часовой башне", NOT big. Next to it horizontally: navigation "Текущие игры" selected with a slim short warm ivory underline and "Правила игры" inactive but readable. On far RIGHT of the header: a small neutral charcoal circular account avatar with letter "А" and subtle downward chevron. Account remains at the extreme right. Header bottom uses only a subtle dark divider, never a gold rule. Very clear horizontal spacing.

Centered main content with width about 1216px, generous side margins and generous breathing room under the header. Main starts around y=165. Title top left "Текущие игры" in a distinguished Cormorant-Garamond-like Cyrillic serif around 54px, warm ivory. Under it one calm sans-serif sentence at 16px: "Выберите комнату и присоединитесь к партии." Top right aligned with the title block: a flat burgundy button with a small plus and exact text "Создать лобби", ivory sans-serif 16px, about 180x46px.

At y around 310: simple TEXT tabs on left "Играть" (active, short ivory underline) and "Смотреть" (inactive muted). On same horizontal row to the right: compact search field about 320px wide with thin neutral border, small search icon and placeholder "Название комнаты", then a quiet secondary "Фильтры" control with a small sliders icon and subtle border. Nothing oversized.

At y around 395: the room list, laid directly on the page background. A restrained borderless TABLE, five aligned columns, horizontal hairline row separators only; no container box, rounded panel or vertical lines. Heading labels in small legible muted sans-serif: "Комната", "Игроки", "Статус", "Ведение"; final action column has no heading. Room name in medium weight Golos-Text-like sans-serif 18px, scenario underneath in muted 14px sans-serif. All other data and actions simple 15-16px sans-serif. Spacious row height about 85px.
Show EXACTLY these five rows:
1. "Вечер в Равенсвуде", beneath "Тучи сгущаются"; players "8 / 12"; status "Набор игроков"; mode "Рассказчик"; action "Присоединиться" followed by a fine right arrow. This is a quiet text-style or very subtly outlined action, not red.
2. "Тайны старой башни" with a small outline LOCK immediately beside title, beneath "Секты и Вистерии"; players "10 / 15"; status "Набор игроков"; mode "Автоматически"; action "Присоединиться" with right arrow.
3. "Ночная смена", beneath "Тучи сгущаются"; players "5 / 8"; status "Набор игроков"; mode "Автоматически"; action "Присоединиться" with right arrow.
4. "По пятницам", beneath "Восход кровавой луны"; players "7 / 10"; status "Набор игроков"; mode "Рассказчик"; action "Присоединиться" with right arrow.
5. "Совет горожан", beneath "Тучи сгущаются"; players "12 / 12"; status "Мест нет"; mode "Рассказчик"; final action area only muted "Мест нет", no active join control.
All statuses are TEXT, without colored badges or background pills. All populated rows visually equal, no selected bright row, no colored icon inventory. Tabular numbers in player counts.
Below table one small calm left aligned line "5 комнат". Leave comfortable blank breathing room below. At bottom if needed only a subtle text link "Как проходит игра" with no separate footer panel.

Everything must feel coherent, deliberate and quiet: real readable interface, precise aligned table columns, short navigation, comfortable negative space, controlled typographic hierarchy. Theme belongs in the serif wordmark and title; operational text stays clean sans-serif. Render no extra text beyond the specified product text.
```

## Уточнение после просмотра Polemica

Режим редактирования первоначального наброска. Изображения версии 1
не изменялись; итог сохранён в отдельном каталоге версии 2.

```text
Use case: ui-mockup. Revise this desktop screen concept using the supplied image as the EDIT TARGET. Preserve the restrained dark palette, readable Russian room data, compact serif wordmark, fine clocktower logo, exactly two header navigation links, rightmost account avatar, consistent clean sans-serif operational text, five aligned table rows, and tiny lock on the private room.

User feedback: The original fantasy screens looked too busy and game-shop-like. The supplied target image is an intermediate attempt. The user now points to the actual room browser at polemicagame.com/game-search as a STRUCTURAL reference. Its useful structure is: large "Играть / Смотреть" text tabs start the main content; immediately underneath is one search bar and a create-lobby button, then the rooms. Adopt that compact, immediately useful composition. Do not add Polemica's promotional right sidebar, avatars, lime branding, ads, community banners or large footer.

Make these specific changes to the supplied target:
1. REMOVE the entire big "Текущие игры" display heading and sentence "Выберите комнату и присоединитесь к партии." REMOVE the "Как проходит игра" footer link. The header already labels this section "Текущие игры", so do not repeat it.
2. Main content is a single wide column, about 1200px on a landscape 1600x1000 canvas, centered with generous margins. Start the content around y=170. Its first content is two fairly large clean sans-serif text tabs "Играть" and "Смотреть", around 30px. Active "Играть" is warm ivory with a short 2px ivory underline, other tab muted. No pill container for tabs.
3. Below tabs with only 22px breathing room, place one toolbar: long search input with search icon and placeholder "Название комнаты", then a small quiet "Фильтры" outline button, then one flat burgundy "＋ Создать лобби" button at far right. Create moves HERE from beside the removed title. All three align at the same 46px height. Search occupies the remaining width. Simple no gradients.
4. Right below the toolbar place a restrained table on a continuous very slightly lighter charcoal surface (#1C1920 against #17151B background), no gold frames, no raised cards, no thick borders, no row pills and no separate panels. A very subtle 12px outer radius on the entire catalog area is acceptable, but it must feel almost flush. Table header 14px, rows about 82px, row text 16px. Preserve five exact rows, current scenarios and player counts. Table columns "Комната", "Игроки", "Статус", "Ведение", then actions. Use the existing ivory foreground and muted warm-gray secondary text. All statuses plain text.
5. Row action "Присоединиться" gets a very quiet small outline button treatment, a thin neutral edge with near-black fill, NOT colored or decorative. No arrow necessary. In the full fifth row, show "Мест нет" in the final action area as passive text, and status "Набор завершён" to avoid repeating "Мест нет" twice.
6. Place small "5 комнат" just below the room list, left aligned. The entire main interface should be compact vertically with real blank breathing space beneath, not artificially stretched. Keep the header around 80px high, with wordmark and navigation comfortably aligned, account far right. Thin dark header divider only.
7. Palette is matte warm charcoal with faint plum cast, warm ivory, readable warm-gray, ONLY ONE muted burgundy filled Create button. Other controls neutral. No scenery, castle illustration, moon, aura, particle, gradients, extra cards, metrics, large page intro or marketing. No redundant headline. Tiny clocktower and serif wordmark are the only thematic ornament.
Output ONE crisp product screenshot at landscape 1600x1000 ratio. No surrounding device frame, annotation or presentation labels. This is a focused website room browser with mature, calm styling. All Russian text correctly rendered.
```
