> **Update (full build):** the visual style was simplified to basic and clean (white background, black buttons, grey borders; no heavy effects). The supplied green-and-gold logo is used as given. The real styles are in `public/assets/css/style.css`; the wireframes below still describe the page layouts.

# SR CASUALS - design system and wireframes (Phase 2)

Direction: premium-minimal, clean-casual. Black, white, silver, grey. Calm, roomy, mobile first.
All values live as CSS variables at the top of `public/assets/css/style.css`.

## 1. Palette

| Token | Value | Use |
|---|---|---|
| `--black` | #0b0b0c | Headings, primary buttons, hero, footer |
| `--ink` | #1a1a1c | Body text |
| `--graphite` | #3a3a3e | Button hover, secondary text |
| `--grey-600` | #6b6b72 | Muted text |
| `--grey-400` | #a4a4ab | Disabled, borders on dark |
| `--silver` | #c9cbd0 | Input borders, accents on dark |
| `--silver-200` | #e4e5e8 | Dividers, card borders |
| `--grey-100` | #f3f3f4 | Alternate section background |
| `--white` | #ffffff | Page background |
| `--ok` / `--warn` / `--danger` | #1f7a4d / #8a5a00 / #b3261e | Status text only; used sparingly |

Contrast: body text on white and white on black both pass normal text contrast; check muted grey text again in Phase 6.

## 2. Typography
- Reliable system fonts only (no downloads, fast, works offline): body `-apple-system, Segoe UI, Roboto, Helvetica Neue, Arial`; headings `Helvetica Neue / Segoe UI / Roboto / Arial`.
- Scale: h1 `clamp(2rem, 7vw, 3.4rem)` bold, tight; h2 `clamp(1.4rem, 4.5vw, 2rem)`; body 16px; small text 0.82-0.9rem.
- Small uppercase "eyebrow" labels with wide letter-spacing for the premium feel.
- Optional later: one free web font (not required).

## 3. Spacing, shape, motion
Spacing scale 4 / 8 / 12 / 16 / 24 / 32 / 48 / 72 px. Radius 10px (inputs), 16px (cards), pill buttons. Soft shadow only on hover. Motion is minimal and disabled for users who prefer reduced motion.

## 4. Components (already in style.css)
- **Header**: sticky, logo left, "Menu" toggle on phones, inline links from 900px.
- **Navigation**: Home, Shop, Custom; Login and Cart are greyed "Phase 3" placeholders.
- **Buttons**: `.btn` (black pill), `.btn.secondary` (outline), `.btn.small`; disabled style; 46px touch height.
- **Inputs**: `.input`, `.select`, `.textarea`, `.field`, `.help`, `.error-text` (46px tall, visible focus ring).
- **Cards**: `.card` with square media area, title, meta, price; `.badge.sample` labels demo data.
- **Notices**: `.notice`, `.notice.warn`.
- **Footer**: black, brand line, Firebase status line.

## 5. Breakpoints (only where needed)
- Default: phone, single column; 2-column product grid.
- 640px: tablet, 3-column grid, 4 category tiles in a row.
- 900px: desktop, inline nav, 4-column grid.

## 6. Logo
Combination mark: black rounded square with silver "SR" and a silver underline, plus wordmark "SR CASUALS" and the tagline (`assets/img/logo.svg`; symbol alone in `logo-mark.svg`, also the favicon). The SR lettering is live SVG text as a placeholder; later replace it with outlined artwork from a designer or a logo tool so it looks identical on every device.

## 7. Wireframes (text; design references only)

### 7.1 Home / store
```
[ Logo ]                         [Menu]
-----------------------------------------
 SR CASUALS
 STYLE THAT SPEAKS.   (black hero)
 [Shop T-shirts] [Design your own]
-----------------------------------------
 Shop by category
 [Men's] [Women's]
 [Unisex] [Custom*]
-----------------------------------------
 Featured (grid 2 x n)
 [img][img]
 name  name
 Rs..  Rs..
-----------------------------------------
 Make it yours: 1 Choose  2 Design  3 Order
-----------------------------------------
 footer
```

### 7.2 Product listing
```
Header
Category tabs: [All][Men's][Women's][Unisex][Custom]
Search [____________] (filters by name in browser)
Grid of cards: image / name / colour dots / price / stock badge
[Load more]
```

### 7.3 Product detail
```
< Back
[ big image ]  [thumb][thumb][thumb]
Name            Rs price
Colour:  (o) (o) (o)
Size:    [S][M][L][XL][XXL]  (out of stock = greyed)
Qty:     [-] 1 [+]
[ Add to cart ]
[ Customise this T-shirt ]   (only if customisable)
Description
```

### 7.4 Cart and checkout
```
Cart
 [img] Name - Colour / Size   qty [-]1[+]  Rs  [x]
 [img] Custom tee (preview)   qty ...      Rs  [x]
 Subtotal / Customisation / Total
[ Checkout ]
-- Checkout --
 Name, Phone, Email
 Address line 1/2, City, State, PIN
 Payment: (o) Cash on Delivery  (only option)
 Order summary
[ Place order ]
```

### 7.5 Account and orders
```
Account  [Profile] [My orders] [Log out]
Profile: name, phone, default address [Save]
My orders: list of  #SRC-... | date | total | status chip
Order detail: items (with design preview), address, status
```

### 7.6 Admin dashboard (Phase 4)
```
Admin   [Dashboard][Products][Categories][Orders]
Counts: [Products n] [Orders n] [Pending n]
Orders table: # | customer | total | status | [open]
Order detail: customer, address, items (+ design preview, artwork link),
              status dropdown [Update]
Products: list [Add] [Edit] [Hide] [Delete]
```

### 7.7 Customisation editor (Phase 5)
```
< Back          Custom T-shirt
 [ shirt mockup with dashed print area ]
 Colour: (o)(o)(o)
 [Add text] [Add image]
 Text: font | size | colour | B I
 selected object: move / resize / rotate handles
 Price: Base Rs + Customisation Rs = Total Rs
 Size [S..XXL]  Qty
 [ Add to cart ]
```
