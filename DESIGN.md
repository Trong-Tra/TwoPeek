# DESIGN.md: how TwoPeek looks

Applies to the landing page, the swap screen (`/app`) and the docs (`/docs`).

## Idea

**Two halves, one seal.** The logo is a keyhole in a door, split down the middle: each leader sees only half of what is behind it, and neither can open it alone. The hero object is that door in 3D: white, in two leaves, with a blue half and an aqua half of the room behind it and a wall between them; the orders on both sides are white and meet only when the door opens. No black ball in it (the owner's choice). The keyhole is always an opening, never a solid object.

Measured against cuberto.com/projects/zelt: white space first, black type, a short text beside one strong picture, very few colours, and real 3D or plain flat shapes with nothing in between.

## The landing page

Nine sections, each one window tall and each with one idea:

| Section | Picture | Ground |
| --- | --- | --- |
| Nobody gets more than a peek | 3D: the door; you peek through, both leaves open, the orders come out and go back, looping | light stage |
| Today, the leader trades around you | flat: three bars, looping | white |
| How it works: split, seal, settle | 3D: jars, a padlock, a scale; plays by itself | light stage, dark while sealed |
| Now try to sandwich it | flat: the slot line, one by one or in a batch you can pull longer | white, grey frame |
| Write an order | flat: a white card and a black card | grey |
| Built with Blood | flat: one black card in Blood's own look (their red, their logo, code in mono) that steps through eight slots, four per leader; three small races under it at their real times, blue is Blood, grey the other. Blood's red stays inside the card. Colours and logo in `lib/blood.ts` | white |
| Fair questions | flat: a list, title left, one answer open at a time on the right, a look Tai asked to keep; the first five of `lib/questions.ts`, shared with `/docs` | grey |
| Talk to us | flat: X and Gmail as the two leaves of the logo's door, the mark on the seam between them; point at one and black pours out of the keyhole over it. Addresses in `lib/contacts.ts` | white |
| Seal your first order | 3D: the hero backwards; the door shuts as you scroll | light stage |

Neighbours never share a ground. Scrolling on past the end fills a bar; once it is full the door opens and you go through it into `/app`, by itself and to the end (`usePastEnd.ts`). Stop before that and the bar empties; only a fresh push at the very end counts, so momentum and the back button never trigger it. The rollover rule lives in `/docs`.

## One system

`components/landing/type.ts` holds all of it; use these and nothing in between.

| | |
| --- | --- |
| Type | `DISPLAY` for the first and last line of the page, `H2` for every section, `LEAD` for text, `LABEL` for small print, `NUMBER` for figures |
| Grid | `GUTTER` at the sides, `SCREEN` above and below; text and picture sit in two columns, or the picture under the text |
| Corners | `CORNER` (28 px) on every card and frame; buttons, switches and dots are fully round. A card inside a frame takes 16 px: the corner less the frame’s 12 px padding |
| Gaps | 12 px between cards, 24 px inside a group, 64 px between columns |
| Movement | `EASE` for anything timed, a soft spring for anything that follows the hand; nothing appears or leaves without easing |

Flat shapes have plain fills: no drawn gloss, bevels, gradients or shadows. Depth belongs to the 3D. Figures sit over a hairline with a small label.

## Swap screen

One window, no scrolling on a desktop, read left to right: the order form, then the batch, then your orders. All flat, except the coins of an order being sealed. The batch panel is grey like the form's frame, with the leaders on the outside and the price between them. Sealed orders take the next free place in rows, on the left in the first leader's turn, then on the right in the second's; a thin bar per slot fills under each. When the window closes both sides move into the middle, open in three rows, and settle onto one line. Leader colours appear only as small marks here, never as blocks. Sealing an order throws your ball into it; yours is black with a white rim, the others carry the colour of the leader whose turn they came in. Candles are green (rose) and red (fell), used only for price moves. Each covers 1, 2, 4 or 8 hours, chosen on the bar above, and two small icons beside it turn the candles into a line of closing prices, green or red for the whole stretch; times below are the visitor’s own. The row above the chart breaks by the room it has, never by its text, so changing network or pair moves nothing. That row holds only what changes the chart; the network is chosen in the pill at the top left that names it.

Sealing an order happens inside the form (`OrderFlow.tsx`); its button never moves. Review: the form's two boxes become two tiles, the amounts glide into them, and two 3D coins turn over once. Sealed: the tiles join, the coin you pay drops into a slot and leaves it as your ball, and the slot shortens until the batch ends. Settled: the coins you got rain down behind a large one and the amount rolls up, or, with no match, your own coin comes back out. The ending is always what happened to the order. Each coin has the colour its token is known by, gold for bitcoin and purple into green for Solana, silver where it has none here; those colours live in `coinOf` in `lib/palette.ts` and appear on coins only. Coins are matte metal, never glossy or plastic: soft light over a faintly domed face, a rounded rim, a milled band between two smooth lips so the outline stays a clean circle, and faces laid out like a struck medal: beads inside the rim, the token’s name and ticker lettered round, engraved waves that differ per token, and its mark, or its ticker, standing out of the face as real raised shape. The back is ours, the split keyhole. Letters say only what is true (`relief.ts` works out the faces in a worker, `mint.ts` makes them, `coins.ts` moves them, loaded once the page is quiet).

## Docs

One page per topic under `/docs/<slug>`, listed in `components/docs/nav.ts` and grouped down the left: the page you are on opens to its sections, with a marker on the one being read. A search box tops the list, level with the header: flat grey, no side, no shadow. It moves on the site’s one curve and never bounces or spins (`SearchMotion.tsx`): the hint slides up to the next one, the box opens smoothly, results rise in one after another, and the mark behind the picked row glides. The icon stays still. Picking a result glides the page to it, across pages too, while everything around it steps back for a moment (`goTo.ts`). It reads the pages themselves. While you type it widens and opens downwards to its results, and the page behind fades back (`/` goes to it, arrows pick, Enter opens). The page title stands level with the header too where there is room beside it (from 1400 px), and below it otherwise. Each page has its title (`H2`) and one line under it, then sections with the text on the left and on the right the thing the text is about: a figure, a table or code. Section titles take the `NUMBER` size. Next and previous sit at the foot of every page. Moving between docs pages skips the black page change; it is reading on, not changing place. All flat, no 3D. Three figures move: one batch played slot by slot (dark while sealed), a small batch whose price and fills change as you edit its orders, and the slots of a batch, which you can take off the chain to see if it still settles. All run on `lib/`; copy facts from the code, not from memory. Research numbers carry a source line under them. Code has a copy button and is the only text that can be selected.

## Between pages

The clicked black button grows until it fills the window, the next page's name rises on it in white, then it draws back to show the new page (`components/PageChange.tsx`). The browser's back and forward buttons play it from the top left. Reduced motion skips it. The header is held by the layout, above the colour, so it stays put on every page. It is a thin white slab seen slightly from above: a solid 5 px side in `steel`, with no outline and no soft shadow (`Nav.tsx`).

## Colour

Every colour lives in `lib/palette.ts`, which feeds the CSS tokens, the 3D objects and the chart. Never write a hex value in a component. To change the look, change the palette name at the bottom of that file; `NEXT_PUBLIC_PALETTE=classic npm run dev` tries another one without editing.

| Token | Means |
| --- | --- |
| `leader-a`, `leader-b` | the first and the second leader; the one exception is blue for Blood in its races (the owner's choice); clear sky blue and lagoon aqua |
| `solid-a`, `solid-b` | the same two on 3D objects, in code only |
| `you` | your order: near black, always; other people's are white in 3D and grey when flat, or a leader's colour where it says whose turn they came in |
| `ink` | text, main buttons, a switch's chosen side; never a large block, except "The leader sees" card |
| `on` | text on both leader colours |
| `bg` | the page, white |
| `mist`, `surface` | stage and quiet panels |
| `up`, `down` | price moves only |

Everything but the two leaders and price moves is white, grey or near black. Black pill for the main action and for a choice that changes the order; white pill on grey (`Segments`) for changing what is shown. Both can be tapped, or held and slid along with the pill under the finger (`useSlide.ts`). The stage goes dark only while a batch is sealed. No page, section or panel background has a tint of any colour, on any page: they are white, grey or near black.

## Type

Host Grotesk for everything, medium weight, tight tracking on large sizes (`components/landing/type.ts`). JetBrains Mono only for hashes.

## Motion

Scrolling is eased and paced: the page answers the wheel on the very next frame and only the end of the move is eased; a little slower around a section in place, quicker between two, so it tends to rest near one but never snaps or takes over (`SmoothScroll.tsx`, `lib/scroll/pace.ts`; mark places with `data-stop="Name"`, which the progress bar shows beside itself; Android phones tick at each one, iPhones only on a tap, up to iOS 26.4; on Android every other control ticks too, see `components/Haptics.tsx`; keep each section one window tall). Scrolling drives most of the page: headline words rise in, the stage opens from a card to full width. **Stories play by themselves:** the sandwich bars loop without end (one block, three, back to one), the batch story starts when it comes into view, and neither needs scrolling to move on, so no section is taller than the window to pin an animation. Every section fits one window (check at 1530×730). The hero mark spins in shut, bursts open and throws its orders out in front of the headline; they shy away from the pointer. The header's mark parts while the page moves and closes at rest. In the 3D, objects turn into each other rather than swap (jars condense into the lock's halves, which part to let the orders out), and every movement is a protocol event: orders landing, the lock closing, the scale levelling. Under `prefers-reduced-motion` scrolling is native, reveals are plain fades, and the batch story cuts between finished states.

A mouse click lands like an order: a thin grey ring spreads from the pointer and a few tiny balls drift out, blue to the left and aqua to the right, gone within about half a second (`components/ClickMark.tsx`). It never blocks a click, and touch and reduced motion skip it.

Keep it smooth: animate `transform`, `opacity` and `clip-path`; no backdrop blur or animated gradients over the 3D; the 3D runs in a worker (`film/engine.tsx`; `Stage.tsx` is the page's side), so it never touches the DOM and follows numbers the page sends; it draws at most every second refresh of a fast screen, fewer while the page scrolls, and stops once a scene is nearly out of the window; `Studio.tsx` names the parts of three it needs (add new ones there); the canvas lowers its own resolution when frames run late.

## Voice

Short, plain sentences to "you". No notes about mock or simulated data on the page (the owner asked for this), but never call mock data real or live, and keep saying that trading isn’t open yet. Never "bulletproof", "zero MEV", "fully private" or "unbreakable".
