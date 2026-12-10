---
name: VOW
description: Keep the promises you make to yourself; the most regular wins.
colors:
  ink-black: "#0E0F12"
  surface: "#17181C"
  surface-raised: "#202127"
  bone: "#F2F2EE"
  bone-muted: "rgba(242,242,238,0.62)"
  bone-faint: "rgba(242,242,238,0.56)"
  fill: "rgba(242,242,238,0.13)"
  fill-subtle: "rgba(242,242,238,0.07)"
  hairline: "rgba(242,242,238,0.1)"
  lime: "#C6F432"
  lime-hover: "#D3FA5C"
  slot: "color-mix(in srgb, #C6F432 20%, #17181C)"
  slot-line: "color-mix(in srgb, #C6F432 62%, transparent)"
  slot-text: "#E2F5A6"
  alert-red: "#FF453A"
  scrim: "rgba(14,15,18,0.94)"
  bone-on-photo: "rgba(242,242,238,0.8)"
  chip-on-photo: "rgba(14,15,18,0.6)"
  chip-line-on-photo: "rgba(242,242,238,0.16)"
  light-paper: "#FAFAF7"
  light-surface: "#FFFFFF"
  dark-green: "#5F7D00"
  light-alert-red: "#FF3B30"
typography:
  display:
    fontFamily: "Space Grotesk, Inter, system-ui, sans-serif"
    fontSize: "clamp(44px, 5.6vw, 84px)"
    fontWeight: 700
    lineHeight: 0.96
    letterSpacing: "-0.045em"
  display-close:
    fontFamily: "Space Grotesk, Inter, system-ui, sans-serif"
    fontSize: "clamp(44px, 7vw, 104px)"
    fontWeight: 700
    lineHeight: 0.96
    letterSpacing: "-0.045em"
  headline:
    fontFamily: "Space Grotesk, Inter, system-ui, sans-serif"
    fontSize: "clamp(34px, 4.6vw, 62px)"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  headline-sm:
    fontFamily: "Space Grotesk, Inter, system-ui, sans-serif"
    fontSize: "clamp(26px, 2.4vw, 34px)"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  figure-lg:
    fontFamily: "Space Grotesk, Inter, system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  title:
    fontFamily: "Space Grotesk, Inter, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  title-md:
    fontFamily: "Space Grotesk, Inter, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  name:
    fontFamily: "Space Grotesk, Inter, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.02em"
  figure:
    fontFamily: "Space Grotesk, Inter, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  wordmark:
    fontFamily: "Space Grotesk, Inter, system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.02em"
  title-sm:
    fontFamily: "Space Grotesk, Inter, system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  stat:
    fontFamily: "Space Grotesk, Inter, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.2
    fontFeature: "tnum"
  lede:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "clamp(16px, 1.35vw, 19px)"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "-0.011em"
  body:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "-0.011em"
  body-ui:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "-0.01em"
  body-sm:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.4
    fontFeature: "tnum"
  label-sm:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.4
    fontFeature: "tnum"
  micro:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "11.5px"
    fontWeight: 600
    lineHeight: 1.3
rounded:
  hairline: "2px"
  bar: "4px"
  track: "5px"
  label: "6px"
  thumb: "8px"
  field: "10px"
  compact: "11px"
  control: "12px"
  row: "14px"
  badge: "16px"
  card: "18px"
  shot: "20px"
  panel: "22px"
  window: "24px"
  device: "30px"
  pill: "999px"
spacing:
  xs: "8px"
  sm: "12px"
  gap: "14px"
  md: "16px"
  lg: "22px"
  xl: "28px"
  block: "56px"
  section: "clamp(96px, 12vw, 168px)"
  close: "clamp(110px, 13vw, 180px)"
components:
  button-primary:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.ink-black}"
    typography: "{typography.body-ui}"
    rounded: "{rounded.control}"
    padding: "12px 18px"
  button-primary-hover:
    backgroundColor: "{colors.lime-hover}"
  button-primary-lg:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.ink-black}"
    rounded: "{rounded.row}"
    padding: "15px 22px"
  button-primary-nav:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.ink-black}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.compact}"
    padding: "9px 15px"
  button-gray:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.bone}"
    rounded: "{rounded.control}"
    padding: "12px 18px"
  button-primary-light:
    backgroundColor: "{colors.ink-black}"
    textColor: "{colors.light-paper}"
    rounded: "{rounded.control}"
    padding: "10px 16px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.bone}"
    rounded: "{rounded.card}"
    padding: "20px"
  card-raised:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.bone}"
    rounded: "{rounded.card}"
    padding: "22px 24px"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.bone}"
    rounded: "{rounded.panel}"
    padding: "28px"
  vow-row:
    backgroundColor: "{colors.fill-subtle}"
    textColor: "{colors.bone}"
    rounded: "{rounded.row}"
    padding: "12px 16px"
  check:
    backgroundColor: "transparent"
    size: "28px"
    rounded: "{rounded.pill}"
  check-done:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.ink-black}"
    size: "28px"
    rounded: "{rounded.pill}"
  segmented:
    backgroundColor: "{colors.fill-subtle}"
    textColor: "{colors.bone-muted}"
    rounded: "{rounded.compact}"
    padding: "3px"
  segmented-thumb:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.bone}"
    rounded: "{rounded.thumb}"
  tag:
    backgroundColor: "{colors.fill-subtle}"
    textColor: "{colors.bone-muted}"
    typography: "{typography.micro}"
    rounded: "{rounded.pill}"
    padding: "4px 9px"
  input:
    backgroundColor: "{colors.fill-subtle}"
    textColor: "{colors.bone}"
    rounded: "{rounded.field}"
    padding: "11px 13px"
  planning-slot:
    backgroundColor: "{colors.slot}"
    textColor: "{colors.slot-text}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
  status-chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.bone-muted}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.badge}"
    padding: "9px 16px"
  photo-tile:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.bone}"
    rounded: "{rounded.panel}"
    padding: "26px"
  photo-chip:
    backgroundColor: "{colors.chip-on-photo}"
    textColor: "{colors.bone}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  photo-frame:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.bone-on-photo}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.panel}"
    padding: "56px 22px 18px"
  screenshot-crop:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.shot}"
  phone-frame:
    backgroundColor: "{colors.ink-black}"
    rounded: "{rounded.device}"
---

# Design System: VOW

## Overview

**Creative North Star: "The Kept Ledger"**

VOW looks like a well-kept ledger read at night: a near-black ground, bone-white type, and one lime mark that appears only where something was committed or kept. The landing page is not a separate marketing skin; it is the app's own world, extended outward, and its hero carries a working replica of the "Aujourd'hui" screen. Anything built later should feel like another screen of the same app.

Density is calm and app-like. Surfaces step up tonally from the ground (ink black to surface to raised surface) and are separated by hairlines, not shadows. Space Grotesk carries headings and the numbers that matter (scores, ranks, positions); Inter or the system face carries everything else. Motion is short, eased out, and caused by the user: a check that draws itself, a leaderboard that reorders, a press that gives slightly.

Around the ledger sits a second material: real photography of effort (sprinting, lifting, studying, running at dawn, stairs, a start line), always sunk into the ink ground by one shared desaturating grade and a functional ink scrim, so the type over it stays legible and the lime stays the only color that speaks. The app is shown only through real captures. The system stays flat: no glow, no neon, no decorative gradients, no 3D tilt. Depth comes from tone; the only lifted objects are framed app captures (the live window, the screenshots, the phone).

**Key Characteristics:**
- Ink-black ground with bone text; tonal surfaces in two steps.
- Lime is scarce and semantic: commit, kept, leader, earned.
- Hairline separators at 10% bone; 18px cards nested inside 22–24px frames.
- Space Grotesk 700 with tight negative tracking for heads and key numbers.
- Tabular numerals everywhere a figure can change.
- Documentary sport and study photography under one shared desaturated grade, darkened by ink scrims, in 22px frames or full bleed.
- Light theme swaps lime for dark green and the primary button for ink black.

## Colors

A monochrome ink-and-bone palette with a single acid-lime voice and a red held in reserve; photography is the only other source of color, and it is always subdued by ink.

### Primary
- **Commit Lime** (#C6F432): the primary action ("Ouvrir VOW", "C'est fait"), the filled check of a kept vow, the progress meter, the first-place position and avatar, the XP pop, the regularity winner's figure, the daily-cap value, and the small live dots. Brightens to **Lit Lime** (#D3FA5C) on hover. Text on lime is always ink black.
- **Dark Green** (#5F7D00): the light theme's accent. It replaces lime for links, meters, checks and tints when the ground is paper.

### Secondary
- **Planning Moss** (lime 20% into surface, line at lime 62%, text #E2F5A6): planned blocks on the 20h→20h day track. A tinted fill with an inset lime outline, never solid lime. Sleep blocks drop to fill-subtle with a fill outline.

### Neutral
- **Ink Black** (#0E0F12): page ground, text on lime, the app icon tile, and the only color a scrim may be made of. A brand commitment.
- **Surface** (#17181C): cards, panels, the app window body, the day track, and the placeholder behind every photo while it loads.
- **Raised Surface** (#202127): cards nested inside a surface (the "À faire maintenant" card, the leaderboard panel).
- **Bone** (#F2F2EE): primary text and the flame mark's outer body.
- **Bone Muted** (62% bone): ledes, secondary lines, nav links, meta.
- **Bone Faint** (56% bone): captions, units, dimmed second headline lines, struck-through kept vows.
- **Fill** (13% bone) and **Fill Subtle** (7% bone): control backgrounds, rows, segmented tracks, avatars.
- **Hairline** (10% bone): every 1px separator and frame border.
- **Paper** (#FAFAF7) and **White** (#FFFFFF): light-theme ground and surfaces, with ink-black text and 10% ink hairlines.

### Over photography
- **Scrim** (ink black at 88–95% at its dense end): the legibility gradient under any text set on a photo. It fades to 0–25% ink where the image is allowed to show.
- **Bone On Photo** (80% bone; observed band 78–85%): ledes, tile copy and captions over a scrim. Bone-muted and bone-faint are too weak here, so text on photos steps up a notch: dimmed second lines rise to 60% (hero) and 72% (closing).
- **Chip On Photo** (ink at 60%) with **Chip Line On Photo** (16% bone inset): neutral module chips set on a photo tile.

### Alert
- **Alert Red** (#FF453A dark, #FF3B30 light): missed commitments and destructive or warning states only.

### Named Rules
**The One Lime Rule.** Lime marks what was committed, kept, led or earned. It is never a section color, a background wash, a chip on a photo or decoration. If removing the lime would not change what the screen means, it should not be lime.

**The Red Is An Alarm Rule.** Red appears only for misses and alerts. A neutral missed-day mark (an outlined empty cell) is preferred where red would shout.

**The Theme Swap Rule.** In the light theme, lime becomes dark green (#5F7D00) and the primary button becomes ink black on paper. Lime never sits on a white or paper ground.

**The Ink Scrim Rule.** A gradient over a photo exists only to make the text on it legible, is made only of ink black at varying alpha, and runs from the text toward the open part of the image; the one other use is a light ink wash that seats an app capture laid over a photo. No colored overlays, no duotones, no tinted washes.

**The One Grade Rule.** Every photo carries the same neutral grade (`saturate(.6) contrast(1.06) brightness(.9)`), so a set shot by different photographers reads as one material and never outshouts the lime. A cold or overly saturated source steps down to the cool variant (`saturate(.28) contrast(1.08) brightness(.82)`). The grade only removes color; it never adds a hue. App captures are never graded.

## Typography

**Display Font:** Space Grotesk (with Inter, system-ui)
**Body Font:** Inter (with -apple-system, Segoe UI, Roboto); the app leads with the system face and falls back to Inter
**Label Font:** Inter with tabular numerals

**Character:** A geometric grotesk with tight negative tracking for statements and scores, over a neutral UI sans that stays out of the way.

### Hierarchy
The scale is two ladders. Space Grotesk 700 climbs 17 / 19 / 21 / 22 / 24 / 26 / 30 / 34px then the fluid heads; Inter runs 11.5 / 12 / 13 / 14 / 15 / 16px plus the fluid lede. Half-pixel values seen in the build (12.5, 13.5, 14.5, 15.5px) are optical trims inside the label and body bands, not new steps.

- **Display** (700, clamp(44px, 5.6vw, 84px), 0.96): the hero statement, set as two lines.
- **Display Close** (700, clamp(44px, 7vw, 104px), 0.96): the closing statement over the start-line photo; the only head allowed past 84px.
- **Headline** (700, clamp(34px, 4.6vw, 62px), 1.02): section heads. The app's page title is the fixed-size version (34px, 1.1).
- **Headline Small** (700, clamp(26px, 2.4vw, 34px)): in-section claims. Step heads in the how-it-works rows use the larger sibling clamp(30px, 3vw, 42px) at -0.035em; photo tiles use clamp(24px, 2.2vw, 32px).
- **Figure Large** (700, 34px; 28px below 900px): the winning regularity figure.
- **Title** (700, 30px, 1.05): screen titles inside the app ("Aujourd'hui").
- **Title Medium** (700, 26px, 1.15): the current task; drops to 22px below 520px.
- **Name** (700, 24px): duel participant names.
- **Figure** (700, 22px): secondary result figures.
- **Wordmark** (700, 21px): "VOW" beside the flame.
- **Title Small** (700, 19px): card and panel titles, table captions, key points; the simulator title sits at 20px. App card titles use 17px at 600.
- **Stat** (700, 17px, tabular): leaderboard scores.
- **Lede** (400, clamp(16px, 1.35vw, 19px), 1.55): section ledes, capped at 44–56ch. The tour caption is a fixed 17px lede.
- **Body** (400, 16px, 1.55): landing prose.
- **Body UI** (500, 15px, 1.4): rows, buttons, list items, the app's base size.
- **Body Small** (400–500, 14px): photo captions, meta lines, the nav button, the status chip.
- **Label** (500–600, 13px, tabular): units, legends, table cells' sub-lines.
- **Label Small** (500–600, 12px, tabular): hour ticks, table heads, the now-line label, the fictional-members note.
- **Micro** (600, 11.5px): tags, ladder sub-labels, cap and midnight markers.

### Named Rules
**The Scores Speak Grotesk Rule.** Every number that ranks or rewards (positions, scores, XP outputs, slider readouts) is set in Space Grotesk 700; every number that can change is tabular.

**The Dim Second Line Rule.** Two-line statements put the claim in bone and the consequence in a dimmer bone on its own line, same size, same weight (bone-faint on ink; 60–72% bone on a photo).

## Layout

Content sits in a centered wrap of min(1240px, 100% − 48px). Sections breathe at clamp(96px, 12vw, 168px) of vertical padding; the closing section over its photo uses clamp(110px, 13vw, 180px). The section directly before the close (ranks) drops its top padding and trims its bottom to clamp(56px, 6vw, 88px), so the close's own padding carries the transition. Inside a section, heads sit in a two-column grid (claim left, lede right, bottom-aligned) that collapses to one column at 980px or 900px. The app itself is a 264px sticky sidebar (72px collapsed) beside a main column capped at 1340px with 34px/40px padding, cards in 18px-gap grids.

Spacing steps observed in reuse: 8, 12, 14, 16, 22, 28px inside components; 56px between a section head and its content. Photo grids and duel rows use a 14px gap. Rows use 8px gaps; cards pad 20–28px. Below 520px, cards and rows tighten (18px card padding, 12px row gaps) and secondary columns (XP per row) drop.

Photography has three placements:
- **Full bleed behind a statement**: the hero photo fills the top min(94vh, 900px) behind the headline and the app window, which overlaps it; the closing photo fills its whole section.
- **Mosaic**: a 12-column grid, 300px rows (240px below 900px), tiles spanning 5×2 / 7 / 4 / 3 columns; every tile spans the full width below 900px.
- **Framed inline**: a 16:11 or 16:9 captioned frame beside or under a section's text.

App screens appear as a 16:10 tour stage (pannable 1000px image below 700px) and in the how-it-works rows: alternating text and capture in a .85fr / 1.15fr grid (gap 32px 72px, rows clamp(64px, 8vw, 112px) apart), the text swapping sides on even rows and stacking above the capture below 900px. The captures are native-scale crops shown at their own aspect ratio; the last row instead sets a phone over a 16:11 photo scene (4:5 below 900px).

## Elevation & Depth

Depth is tonal. Ground, surface and raised surface step up in value, and hairline borders define frames. The dark theme has no resting shadows (the app's shadow token is `none`). Lifted objects are framed app captures only: the live window, the screenshot stage, the step screenshots and the phone frame each carry a long, soft, low drop so they read as real screens sitting on the page. Photographs do not lift: they sit flush in their frames and recede behind ink scrims, which act as depth (the image is behind, the type is in front). In the light theme, cards get a faint two-layer ambient shadow because white on paper has too little tonal step.

### Shadow Vocabulary
- **Window Lift** (`box-shadow: 0 30px 80px -30px rgba(0,0,0,.7), 0 2px 6px rgba(0,0,0,.25)`): the live app window and the screenshot stage.
- **Shot Lift** (`box-shadow: 0 30px 80px -40px rgba(0,0,0,.8)`): step screenshot crops.
- **Phone Lift** (`box-shadow: 0 0 0 7px #202127, 0 0 0 8px rgba(242,242,238,.14), 0 40px 70px -20px rgba(0,0,0,.85)`): the phone frame; the first two layers draw its bezel and hairline edge, the third lifts it.
- **Light Card** (`box-shadow: 0 1px 2px rgba(14,15,18,.04), 0 6px 20px rgba(14,15,18,.05)`): cards in the light theme.

### Named Rules
**The Tonal Stack Rule.** Separate with tone and hairlines first. A shadow is allowed only on a framed app capture (window, stage, screenshot, phone), or on light-theme cards. Photos get a scrim, never a shadow.

## Shapes

Soft, consistent rounding that nests: 24px window frames contain 18px cards, which contain 12–14px rows and buttons, which contain 8px thumbs. Panels, photo tiles and captioned photo frames outside the window use 22px; step screenshots and the photo scene behind the phone use 20px, the screenshots with a hairline border; the phone frame is 30px with a 7px raised-surface bezel. Compact controls (segmented track, top-bar button) use 11px; fields 10px; badge-like chips (ladder step, status chip) 16px. Thin tracks round to their own height (5px meter, 6px range). Checks, avatars and dots are full circles; tags and photo chips are fully rounded. Borders are always 1px hairlines; inset 1.5–2px outlines draw unfilled checks, planning blocks and empty-day marks. Bar-chart columns round their tops (4px) more than their bases (2px); the hour lane uses 4px and the now-line label 6px. Full-bleed photos are never rounded; inline photos are always clipped to 22px.

## Components

### Buttons
Compact and tactile; they give slightly under the finger.
- **Shape:** gently rounded (12px; 14px for the large hero size; 11px in the top bar).
- **Primary:** lime with ink-black text, 600 weight, 12px 18px padding (15px 22px large, 9px 15px in the top bar). In the light theme, ink black with paper text.
- **Hover / Focus:** hover brightens lime to #D3FA5C (gated to fine pointers); press scales to 0.97 in 160ms ease-out; focus shows a 3px lime ring at 55% offset 2px.
- **Gray:** fill background with bone text, hover to 18% bone. App also has a tinted variant (accent at 16%) and a red variant (red at 15%) for destructive actions.
- **Text link:** bone-muted, underlined with a hairline-colored underline that strengthens on hover.

### Check (signature)
- **Style:** 28px circle with a 2px bone-faint inset ring; hover rings it lime.
- **Done:** fills lime, the tick draws itself (stroke-dashoffset, 260ms ease-out, 60ms delay) in ink black; the row's title goes bone-faint with a strike.

### Cards / Containers
- **Corner Style:** 18px cards, 22px panels, 24px windows.
- **Background:** surface; nested cards use raised surface.
- **Shadow Strategy:** none at rest (see Elevation & Depth).
- **Border:** 1px hairline on panels and windows; app cards are borderless.
- **Internal Padding:** 20px (app cards), 22–24px (raised card), 26–28px (duel rows, panels).

### Chips
- **Tag:** fill-subtle, bone-muted, 11.5px/600, fully rounded, 4px 9px.
- **Status chip:** surface with a hairline, 16px radius, 9px 16px, 14px bone-muted with a bone value and an 8px lime live dot. Over a photo it darkens to ink at 72%.
- **Photo chip:** ink at 60% with a 16% bone inset line, bone text 12.5px/500, fully rounded, 4px 10px. Names an app module on a photo tile; never lime.

### Segmented Control
- **Style:** fill-subtle track, 3px padding, 11px radius; a fill thumb (8px radius) slides under the active option in 300ms ease-out. Inactive labels are bone-muted, active bone. Uses `aria-pressed`.

### Leaderboard Row (signature)
- Grid of position, 34px avatar, name, score. The leader's position is lime and its avatar is lime with ink text; "me" sits on fill-subtle. Scores are Space Grotesk 17px. Rows reorder with a FLIP move (300ms, ease-in-out); a bumped score flashes lime.

### Inputs / Fields
- **Style:** fill-subtle background, no border, 10px radius, 11px 13px padding.
- **Focus:** background steps to fill with a 3px accent ring at 30%.
- **Disabled:** 50% opacity.
- **Range:** 6px track filled lime to the value; 22px bone thumb with a 4px surface ring, scaling to 1.12 while dragged.

### Navigation
- **Landing top bar:** sticky, 68px, ink-black ground; a hairline appears once scrolled. Flame mark plus "VOW" in Space Grotesk 700 21px, bone-muted links that brighten on hover, a small primary button at the right. Links hide under 860px.
- **App sidebar:** 264px, sticky, 1px hairline on the right, translucent ground with backdrop blur; items 15px/500 at 9px radius, hover fill-subtle, active fill. Collapses to 72px showing only the flame tile.

### Planning Slot
- Planning-moss fill with an inset 1.5px lime-62% line and light-lime text, 12px radius, on an hourly hairline grid; sleep slots are neutral. A dashed bone line marks midnight; a solid bone line with a bone label marks now.

### Imagery
Real people in effort, shot documentary-style: a sprinter in the blocks, a deadlift, yoga at sunset, a hand ticking a notebook, a student taking notes, runners at dawn, sneakers on concrete stairs, a hand on a start line. Every photo carries the shared grade (The One Grade Rule); the cold blue dawn run uses the cool variant. Photos are cropped with `object-fit: cover` and a deliberate focal point, loaded lazily (the hero eagerly), sized with explicit width and height, given French alt text, and credited in the footer. App imagery is always a real capture of the app, never a mock-up.

**The No Borrowed Marks Rule.** No photo shows a third-party brand mark, logo or legible signage. The mark is cropped out of the image file itself (a `-crop` derivative), never hidden by a scrim, a chip or `object-position`, so it cannot reappear at another breakpoint.

- **Full-bleed hero photo:** a crop free of logos and signage, behind the headline, no radius. Scrim runs left to right (95% → 82% at 38% → 42% at 70% → 25% ink) under the text column, plus a bottom fade into the ground. Below 980px the photo moves above the headline (hero top padding min(56vw, 300px), photo height min(150vw, 760px), focal point 24% 70%) under a top-light vertical scrim (10% → 30% at 30% → 88% at 58% → solid at 80%), so the athlete reads clearly and the type sits on near-solid ground.
- **Photo tile (signature):** 22px radius, surface placeholder, 26px padding, content pinned to the bottom. Bottom scrim 94% → 70% at 38% → 8% at 72%. Title in Space Grotesk, copy in bone-on-photo capped at 44ch, a row of photo chips naming the app modules it uses. Hover zooms the image to 1.04 over 500ms ease-out on fine pointers.
- **Captioned photo frame:** a figure with a 22px radius on surface; the figcaption sits on a bottom scrim (88% → 0 over 56px of top padding), 14px bone-on-photo with a bold bone lead phrase ("7h00.", "Une marche après l'autre."). Hover zooms to 1.03 over 500ms.
- **Step screenshot:** a native-scale crop of a real app screen at its own aspect ratio (no scaling, no fixed frame ratio), 20px radius, hairline border, surface, Shot Lift. Ungraded.
- **Phone scene:** a graded 16:11 photo, 20px radius, under a light ink wash (15% → 55% left to right), with a phone frame (9:18, 30px radius, ink body, 7px raised-surface bezel, Phone Lift) showing the real mobile capture anchored at its top. On desktop the phone sits right (9%), width min(38%, 240px), and overhangs the photo's bottom by 18%; the scene reserves 12% bottom margin for it. Below 900px the scene turns 4:5 and the phone centers (left 50%, translateX(-50%)), width 50%, bottom 6%, fully inside the photo with no overhang and no reserved margin. The step-3 scene uses the logo-free crop pushup-crop.jpg.
- **Tour stage:** 16:10, 24px radius, hairline, window lift; captures crossfade with a 6px blur over 360ms.
- **Closing photo:** full bleed behind the closing statement, a wide crop (startline.jpg, 2000×694) of the lower start-line band of the hero sprint photo, so the page ends where it began; object-position 50% 50%, shared grade, vertical ink fade at top and bottom (solid → 30% at 14% → 30% at 80% → solid) plus a soft central ink vignette so the centered type holds.

## Do's and Don'ts

### Do:
- **Do** keep the ground ink black (#0E0F12) and step depth through surface (#17181C) and raised surface (#202127).
- **Do** reserve lime for the commit action, kept states, the leader and earned figures (The One Lime Rule).
- **Do** switch to dark green (#5F7D00) and an ink-black primary button in the light theme.
- **Do** set ranking and reward numbers in Space Grotesk 700 with tabular numerals.
- **Do** nest radii: 30px phone, 24px window, 22px panel and photo, 20px step screenshot and scene, 18px card, 12–14px row and button, 8px thumb.
- **Do** give every photo the shared neutral grade (cool variant for cold sources) and never grade app captures.
- **Do** put every photo under an ink scrim that starts at 88–95% where text sits, and raise text on photos to 78–85% bone.
- **Do** use documentary photos of real effort with explicit dimensions, alt text, lazy loading and a footer credit; show the app only through real captures.
- **Do** crop third-party brand marks and logos out of the photo file itself (The No Borrowed Marks Rule).
- **Do** ease out (cubic-bezier(.23,1,.32,1)), keep presses at scale 0.97, gate hover (including photo zoom) to fine pointers, and give every movement a reduced-motion fallback.
- **Do** show the flame mark with "VOW"; the collapsed state shows the flame alone.

### Don't:
- **Don't** add glow, neon, decorative gradients or 3D-tilted screenshots; gradients appear only as functional fills (range track, scroll-edge mask, hour grid) and ink legibility scrims over photos.
- **Don't** tint, duotone or give photos a hue grade, or lay a colored overlay on them; the only grade is the shared desaturation, and the scrim is ink only.
- **Don't** put a shadow on anything but a framed app capture (window, stage, screenshot, phone) or a light-theme card; photos never carry one.
- **Don't** set lime chips or lime washes on photography; module chips on photos are neutral ink.
- **Don't** ship a photo carrying a brand mark, logo or legible signage, or mask one with a scrim, chip or focal point instead of cropping it out.
- **Don't** use red for anything but misses and alerts.
- **Don't** put lime on a white or paper ground, or set bone text on lime.
- **Don't** use a solid lime block for planned time; planning uses the moss tint with a lime outline.
- **Don't** introduce translucent glass on landing or content surfaces; backdrop blur belongs only to the app's sticky sidebar chrome.
