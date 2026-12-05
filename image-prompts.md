# Image prompts for the prototype (ChatGPT image generation)

## Why these prompts exist

The two reference sites (kaiunya.jp / kaisyain.jp, both run by 小林大伸堂) state in their footer:

> このサイトの著作権は小林大伸堂にあります。許可なくコンテンツの使用を禁止します。

So none of their photos are used. The prototype uses images generated with ChatGPT from the prompts below.

## Status (2026-12-05): all 31 images generated and placed

All 31 slots now show a generated photo (WebP). The list of which source file went to which ID is in `tools/image-map.json`. A few images were added beyond the original list:

| ID | Source | Where it appears |
|---|---|---|
| IMG-HERO | portrait version of the hero still life | Top banner on phones (portrait) |
| IMG-HERO-W | square version of the same scene | Top banner on tablets and PC (right half) |
| IMG-P-GINKOU-2 | second striped-horn seal | 銀行印 gallery: 「縞水牛の模様は一本ずつ異なります」 |
| IMG-C-KAKU-2 | second boxwood square seal | 会社角印 gallery: another angle |
| IMG-MAT-*-T | cropped automatically from the right half of each material image | Material swatches (top page, product spec, material description) |

## How to replace an image

1. Generate the new image (prompt below), and save it in any folder, named by its ID, for example `IMG-HERO.png`.
2. Convert it: `node tools/images.mjs <that folder>`. This needs the `sharp` package once (`npm i sharp`). It writes `images/IMG-HERO.webp` (large), `images/IMG-HERO-s.webp` (small) and updates `src/images.js` (size, average colour and the blurred preview shown while loading).
3. Rebuild: `node src/build.mjs`. This updates `index.html`, which loads its photos from `images/`. Commit and push `index.html` and the new `images/*.webp` files, and Vercel redeploys the site. (`node src/build.mjs --standalone` also writes `index-standalone.html`, one file with the photos embedded, for sending offline. It is never deployed.)
4. To see which ID sits where, open the prototype guide (left panel on PC, or the round 「試作 案内」 button on a phone) and turn on **「Wix実装メモ・画像IDを表示」**. Each slot then shows its ID in the corner.

Notes:

- Keep the subject centred. The same image is cropped to different shapes on phone and PC (`object-fit: cover`).
- Every prompt says "no characters on the seal face". AI image models produce broken kanji, and fake engraving would look wrong to a seal craftsman.
- These images are only for the proposal. In the real build, the shop's own product photos (本柘・黒水牛・縞水牛・白水牛) replace them, as the posting says.
- A product photo shows one material (its caption says which, for example 「写真は黒水牛です」). When the customer picks another material, the product page gallery switches its material photo to the chosen one. In Wix this is handled by attaching a photo to each material option.

## Shared style (already included in every prompt)

> Photorealistic commercial product photography for a traditional Japanese hanko (personal name seal) specialty shop. Soft natural window light from the upper left, gentle soft shadows, calm and refined mood. Palette of warm off-white washi paper, light natural wood, sumi black and small vermilion accents. High detail, shallow depth of field. No text, no letters, no kanji, no logos, no watermarks anywhere in the image. The carved end (seal face) of every seal is hidden or turned away, so no characters are visible.

Material reference (used in the prompts):

| Material | What it looks like |
|---|---|
| 本柘 (hon-tsuge) | Pale honey-yellow Japanese boxwood with very fine, subtle grain, satin finish |
| 黒水牛 (black buffalo horn) | Deep jet-black polished horn with a soft glossy sheen |
| 縞水牛 (striped buffalo horn) | Creamy translucent ivory-white horn with natural dark brown/black vertical streaks, every piece unique |
| 白水牛 (white buffalo horn) | Translucent creamy white horn with a faint amber glow and almost no streaks, very elegant |

Seal shape: a straight cylindrical rod about 60 mm long and 10–21 mm in diameter, flat ends, with a tiny dot marker near the top. The company square seal (角印) is a square rod.

---

## 1. Top page

### IMG-HERO — Top banner (ショップトップの大バナー)
Size: **1536×1024** (landscape). Text sits over the lower half, so keep the bottom darker and less busy.

```
Photorealistic commercial product photography for a traditional Japanese hanko (personal name seal) specialty shop. A dark, atmospheric craftsman's workbench made of aged wood. In the centre, one tall polished jet-black buffalo-horn seal stands upright; beside it a creamy white horn seal lies on its side, and a slim traditional engraving chisel rests nearby. A sheet of washi paper shows a soft vermilion round seal impression with no readable characters (just an abstract red ring). Warm light falls from the upper left, the lower part of the frame fades into deep shadow. Calm, premium, handcrafted mood. Palette of dark wood, sumi black, warm amber light and a small vermilion accent. High detail, shallow depth of field. No text, no letters, no kanji, no logos, no watermarks. The carved end of every seal is hidden, so no characters are visible.
```

### IMG-CRAFTSMAN — Craftsman section (職人紹介)
Size: **1536×1024**

```
Photorealistic close-up photograph of a Japanese seal engraver's hands at work, seen from the side: the left hand holds a pale honey-yellow boxwood seal in a small wooden clamp, the right hand holds a fine engraving chisel. A magnifying loupe and a few chisels lie on a worn wooden workbench. Only hands and forearms in a dark indigo work garment are visible, no face. Warm focused desk lamp light, dark background, quiet concentration. High detail, shallow depth of field. No text, no letters, no kanji, no logos, no watermarks. The carved face of the seal is turned away from the camera, so no characters are visible.
```

---

## 2. "お祝いから選ぶ" scene cards

### IMG-SCENE-BIRTH — Birth gift (出産祝い)
Size: **1536×1024**

```
Photorealistic lifestyle product photograph for a Japanese hanko shop. A small pale honey-yellow boxwood seal lies inside an open light paulownia (kiri) wooden gift box lined with soft cream fabric, tied with a pale pink ribbon. Around it: a tiny knitted baby sock, a soft white baby blanket and a sprig of baby's breath flowers, on a light wooden table. Soft morning window light, gentle pastel pink and cream palette, warm and tender mood. High detail, shallow depth of field. No text, no letters, no kanji, no logos, no watermarks. The carved end of the seal is hidden, so no characters are visible.
```

### IMG-SCENE-GRAD — Graduation / coming of age / first job (卒業・成人・就職祝い)
Size: **1536×1024**

```
Photorealistic lifestyle product photograph for a Japanese hanko shop. Three polished jet-black buffalo-horn seals of slightly different sizes stand on a clean light desk next to a new navy business card case, a fountain pen and a folded blank document. A few cherry blossom petals are scattered on the desk. Bright fresh spring morning light, palette of soft blue-grey, white and black with a touch of pink, hopeful "first step into society" mood. High detail, shallow depth of field. No text, no letters, no kanji, no logos, no watermarks. The carved ends of the seals are hidden, so no characters are visible.
```

### IMG-SCENE-WEDDING — Wedding gift (結婚祝い)
Size: **1536×1024**

```
Photorealistic lifestyle product photograph for a Japanese hanko shop. An elegant translucent creamy-white buffalo-horn seal rests in an open paulownia (kiri) gift box on an indigo furoshiki cloth. Beside the box: two simple gold wedding rings and a few small white flowers. Soft warm natural light, ivory, gold and indigo palette, graceful and heartfelt mood of a parent's gift to a daughter getting married. High detail, shallow depth of field. No text, no letters, no kanji, no logos, no watermarks. The carved end of the seal is hidden, so no characters are visible.
```

### IMG-SCENE-COMPANY — Company founding banner (会社設立・開業)
Size: **1536×1024**. Text sits on the left, so keep the subject on the right half.

```
Photorealistic commercial product photograph for a Japanese hanko shop. On a dark navy desk, three company seals stand on the right side of the frame: two polished black buffalo-horn round seals and one black square seal, next to a blank document and a slim black pen. The left half of the frame is calm dark navy negative space. Cool, confident, professional lighting with a subtle gold reflection, palette of deep navy, black and gold. Mood of starting a new business. High detail. No text, no letters, no kanji, no logos, no watermarks. The carved ends of the seals are hidden, so no characters are visible.
```

---

## 3. Materials (素材カード・比較)

Size for all four: **1536×1024**. Same composition each time so the cards look consistent.

### IMG-MAT-TSUGE — 本柘

```
Photorealistic studio product photograph on a warm off-white washi paper background. One upright Japanese seal made of pale honey-yellow boxwood (hon-tsuge), straight cylindrical rod with a satin finish and very fine subtle wood grain, standing on the left; on the right, a close-up of the same boxwood's smooth top end showing its fine, even texture. Soft natural light from the upper left, gentle shadow. Clean, minimal, premium. No text, no letters, no kanji, no logos, no watermarks. The carved seal face is not visible.
```

### IMG-MAT-KURO — 黒水牛

```
Photorealistic studio product photograph on a warm off-white washi paper background. One upright Japanese seal made of deep jet-black polished buffalo horn, straight cylindrical rod with a soft glossy sheen and subtle reflections, standing on the left; on the right, a close-up of the same black horn's smooth polished top end. Soft natural light from the upper left, gentle shadow. Clean, minimal, premium. No text, no letters, no kanji, no logos, no watermarks. The carved seal face is not visible.
```

### IMG-MAT-SHIMA — 縞水牛

```
Photorealistic studio product photograph on a warm off-white washi paper background. One upright Japanese seal made of striped buffalo horn: creamy translucent ivory-white horn with natural dark brown and black vertical streaks, every streak irregular and unique, straight cylindrical rod with a polished finish, standing on the left; on the right, a close-up of the same horn's top end showing the natural stripes. Soft natural light from the upper left, gentle shadow. Clean, minimal, premium. No text, no letters, no kanji, no logos, no watermarks. The carved seal face is not visible.
```

### IMG-MAT-SHIRO — 白水牛

```
Photorealistic studio product photograph on a warm off-white washi paper background. One upright Japanese seal made of white buffalo horn: translucent creamy white with a faint warm amber glow and almost no streaks, straight cylindrical rod with an elegant polished finish, standing on the left; on the right, a close-up of the same horn's luminous top end. Soft natural light from the upper left, gentle shadow. Clean, minimal, luxurious. No text, no letters, no kanji, no logos, no watermarks. The carved seal face is not visible.
```

---

## 4. Personal seal products (個人印)

Size for all: **1024×1024** (square). Background: warm beige-to-cream gradient with a soft floor shadow, so all product cards match.

### IMG-P-JITSUIN — 実印

```
Photorealistic square product photograph for a Japanese hanko shop. A single polished jet-black buffalo-horn seal, 15 mm diameter and 60 mm long, standing upright in the centre on a warm cream surface, with a soft shadow. Plain warm beige-to-cream gradient background, soft natural light from the upper left. Premium, minimal e-commerce style. No text, no letters, no kanji, no logos, no watermarks. The carved seal face is not visible.
```

### IMG-P-GINKOU — 銀行印

```
Photorealistic square product photograph for a Japanese hanko shop. A single striped buffalo-horn seal (creamy ivory with natural dark vertical streaks), 13.5 mm diameter and 60 mm long, standing upright in the centre on a warm cream surface, with a soft shadow. Plain warm beige-to-cream gradient background, soft natural light from the upper left. Premium, minimal e-commerce style. No text, no letters, no kanji, no logos, no watermarks. The carved seal face is not visible.
```

### IMG-P-MITOME — 認印・仕事印

```
Photorealistic square product photograph for a Japanese hanko shop. A single pale honey-yellow boxwood seal, 12 mm diameter and 60 mm long, standing upright in the centre on a warm cream surface, with a soft shadow; a small black seal case lies slightly behind it. Plain warm beige-to-cream gradient background, soft natural light from the upper left. Friendly, minimal e-commerce style. No text, no letters, no kanji, no logos, no watermarks. The carved seal face is not visible.
```

### IMG-P-SET-JG — 実印＋銀行印セット

```
Photorealistic square product photograph for a Japanese hanko shop. Two polished jet-black buffalo-horn seals standing upright side by side in the centre, the left one slightly thicker (15 mm) than the right one (13.5 mm), both 60 mm long, on a warm cream surface with soft shadows. Two matching black seal cases lie in front. Plain warm beige-to-cream gradient background, soft natural light. Premium, minimal e-commerce style. No text, no letters, no kanji, no logos, no watermarks. The carved seal faces are not visible.
```

### IMG-P-SET-GM — 銀行印＋認印セット

```
Photorealistic square product photograph for a Japanese hanko shop. Two pale honey-yellow boxwood seals standing upright side by side in the centre, the left one slightly thicker (13.5 mm) than the right one (12 mm), both 60 mm long, on a warm cream surface with soft shadows. Plain warm beige-to-cream gradient background, soft natural light. Friendly, minimal e-commerce style. No text, no letters, no kanji, no logos, no watermarks. The carved seal faces are not visible.
```

### IMG-P-SET-JM — 実印＋認印セット

```
Photorealistic square product photograph for a Japanese hanko shop. Two translucent creamy-white buffalo-horn seals with a faint amber glow standing upright side by side in the centre, the left one clearly thicker (15 mm) than the right one (12 mm), both 60 mm long, on a warm cream surface with soft shadows. Plain warm beige-to-cream gradient background, soft natural light. Elegant, minimal e-commerce style. No text, no letters, no kanji, no logos, no watermarks. The carved seal faces are not visible.
```

### IMG-P-SET-JGM — 実印＋銀行印＋認印 3本セット

```
Photorealistic square product photograph for a Japanese hanko shop. Three polished jet-black buffalo-horn seals standing upright in a row in the centre, decreasing in thickness from left to right (15 mm, 13.5 mm, 12 mm), all 60 mm long, on a warm cream surface with soft shadows. Three matching seal cases lie neatly in front, and an open paulownia gift box is softly blurred in the background. Plain warm beige-to-cream gradient background, soft natural light. Premium e-commerce style. No text, no letters, no kanji, no logos, no watermarks. The carved seal faces are not visible.
```

---

## 5. Company seal products (会社印)

Size for all: **1024×1024** (square). Background: cool light grey-blue gradient, which separates company products from personal ones.

### IMG-C-JITSUIN — 会社実印（代表者印）

```
Photorealistic square product photograph for a Japanese hanko shop. A single polished jet-black buffalo-horn company seal, 18 mm diameter and 60 mm long, with a gently rounded top, standing upright in the centre on a pale grey-blue surface with a soft shadow. Plain cool light grey-blue gradient background, clean soft studio light. Professional, minimal e-commerce style. No text, no letters, no kanji, no logos, no watermarks. The carved seal face is not visible.
```

### IMG-C-GINKOU — 会社銀行印

```
Photorealistic square product photograph for a Japanese hanko shop. A single striped buffalo-horn company seal (creamy ivory with natural dark vertical streaks), 16.5 mm diameter and 60 mm long, standing upright in the centre on a pale grey-blue surface with a soft shadow. Plain cool light grey-blue gradient background, clean soft studio light. Professional, minimal e-commerce style. No text, no letters, no kanji, no logos, no watermarks. The carved seal face is not visible.
```

### IMG-C-KAKU — 会社角印

```
Photorealistic square product photograph for a Japanese hanko shop. A single square company seal made of pale honey-yellow boxwood, a square rod 21 mm wide and about 60 mm tall, standing upright in the centre at a slight angle so two sides are visible, on a pale grey-blue surface with a soft shadow. Plain cool light grey-blue gradient background, clean soft studio light. Professional, minimal e-commerce style. No text, no letters, no kanji, no logos, no watermarks. The carved seal face is not visible.
```

### IMG-C-MITOME — 会社認印

```
Photorealistic square product photograph for a Japanese hanko shop. A single pale honey-yellow boxwood round company seal, 13.5 mm diameter and 60 mm long, standing upright in the centre on a pale grey-blue surface with a soft shadow, next to a small stack of blank office papers. Plain cool light grey-blue gradient background, clean soft studio light. Professional, minimal e-commerce style. No text, no letters, no kanji, no logos, no watermarks. The carved seal face is not visible.
```

### IMG-C-SET-JG — 会社実印＋銀行印セット

```
Photorealistic square product photograph for a Japanese hanko shop. Two polished jet-black buffalo-horn round company seals standing upright side by side in the centre (18 mm and 16.5 mm diameter, both 60 mm long), on a pale grey-blue surface with soft shadows, two black leather seal cases in front. Plain cool light grey-blue gradient background, clean soft studio light. Professional, premium e-commerce style. No text, no letters, no kanji, no logos, no watermarks. The carved seal faces are not visible.
```

### IMG-C-SET-JK — 会社実印＋角印セット

```
Photorealistic square product photograph for a Japanese hanko shop. One polished jet-black buffalo-horn round company seal (18 mm diameter) and one black square company seal (21 mm square rod), both about 60 mm tall, standing upright side by side in the centre on a pale grey-blue surface with soft shadows. Plain cool light grey-blue gradient background, clean soft studio light. Professional, premium e-commerce style. No text, no letters, no kanji, no logos, no watermarks. The carved seal faces are not visible.
```

### IMG-C-SET-JGK — 会社実印＋銀行印＋角印 3本セット

```
Photorealistic square product photograph for a Japanese hanko shop. Three company seals standing upright in a row in the centre: two polished jet-black buffalo-horn round seals (18 mm and 16.5 mm diameter) and one black square seal (21 mm square rod), all about 60 mm tall, on a pale grey-blue surface with soft shadows; a closed paulownia storage box is softly blurred behind them. Plain cool light grey-blue gradient background, clean soft studio light. Professional, premium e-commerce style. No text, no letters, no kanji, no logos, no watermarks. The carved seal faces are not visible.
```

---

## 6. Cases and accessories (ケース・付属品のサムネイル)

Size for all: **1024×1024**. These show as small square thumbnails, so keep one object, centred, on a plain background.

### IMG-CASE-STD — スタンダードケース（標準付属）

```
Photorealistic square product photograph. A simple black Japanese hanko seal case: a slim elongated rounded box with a snap lid, slightly open to show a small built-in red ink pad inside, centred on a plain warm off-white background with a soft shadow. Clean e-commerce thumbnail style. No text, no letters, no logos, no watermarks.
```

### IMG-CASE-LEATHER — 本革ケース

```
Photorealistic square product photograph. A dark brown genuine leather Japanese hanko seal case with visible fine stitching along the edges, slim elongated shape, slightly open to show a small red ink pad inside, centred on a plain warm off-white background with a soft shadow. Premium e-commerce thumbnail style. No text, no letters, no logos, no watermarks.
```

### IMG-CASE-CHIRIMEN — ちりめん和柄ケース

```
Photorealistic square product photograph. A Japanese hanko seal case covered in soft pink chirimen crepe fabric with a delicate traditional small-flower pattern, slim elongated rounded shape, centred on a plain warm off-white background with a soft shadow. Gentle, gift-like e-commerce thumbnail style. No text, no letters, no logos, no watermarks.
```

### IMG-CASE-KOKUTAN — 黒檀調 高級ケース

```
Photorealistic square product photograph. A luxurious Japanese hanko seal box with a dark ebony wood-grain finish, a rectangular hinged lid slightly open to reveal a red velvet interior and a small red ink pad, centred on a plain warm off-white background with a soft shadow. Premium e-commerce thumbnail style. No text, no letters, no logos, no watermarks.
```

### IMG-SHUNIKU — 高級練朱肉

```
Photorealistic square product photograph. A round traditional Japanese vermilion seal-ink paste container (neri-shuniku) with a dark lacquered lid set beside it, the bright vermilion ink surface visible, resting on a small paulownia wooden box, centred on a plain warm off-white background with a soft shadow. Premium e-commerce thumbnail style. No text, no letters, no logos, no watermarks.
```

### IMG-MAT — 捺印マット

```
Photorealistic square product photograph. A small black rubber seal-stamping mat (natsuin mat) lying flat at a slight angle, with one faint abstract vermilion ring impression on a white paper slip beside it (no readable characters), centred on a plain warm off-white background with a soft shadow. Clean e-commerce thumbnail style. No text, no letters, no kanji, no logos, no watermarks.
```

### IMG-GIFT-KIRI — 桐箱・風呂敷包み

```
Photorealistic square product photograph. A light paulownia (kiri) wooden gift box neatly wrapped in an indigo furoshiki cloth tied with a traditional knot on top, centred on a plain warm off-white background with a soft shadow. Elegant Japanese gift-wrapping, e-commerce thumbnail style. No text, no letters, no logos, no watermarks.
```

---

## Checklist (31 images)

| ID | Where it appears | Size |
|---|---|---|
| IMG-HERO | Top banner | 1536×1024 |
| IMG-CRAFTSMAN | Top, craftsman section | 1536×1024 |
| IMG-SCENE-BIRTH | Top, お祝いから選ぶ | 1536×1024 |
| IMG-SCENE-GRAD | Top, お祝いから選ぶ | 1536×1024 |
| IMG-SCENE-WEDDING | Top, お祝いから選ぶ | 1536×1024 |
| IMG-SCENE-COMPANY | Top, company banner | 1536×1024 |
| IMG-MAT-TSUGE / KURO / SHIMA / SHIRO | Material cards (every product page, top page) | 1536×1024 |
| IMG-P-JITSUIN / GINKOU / MITOME | Personal single products | 1024×1024 |
| IMG-P-SET-JG / SET-GM / SET-JM / SET-JGM | Personal sets | 1024×1024 |
| IMG-C-JITSUIN / GINKOU / KAKU / MITOME | Company single products | 1024×1024 |
| IMG-C-SET-JG / SET-JK / SET-JGK | Company sets | 1024×1024 |
| IMG-CASE-STD / LEATHER / CHIRIMEN / KOKUTAN | Case options in the name-entry form | 1024×1024 |
| IMG-SHUNIKU / IMG-MAT / IMG-GIFT-KIRI | Accessory and gift options | 1024×1024 |
