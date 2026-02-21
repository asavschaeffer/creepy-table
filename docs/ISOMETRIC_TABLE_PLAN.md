# Isometric Table Implementation Plan

A step-by-step plan to convert the top-down circular table into an isometric view with an AI-generated scene background.

---

## Overview

| Phase | Scope | Est. Effort |
|-------|-------|-------------|
| 1 | Isometric CSS transform + player repositioning | 2–3 hours |
| 2 | AI image generation integration | 2–4 hours |
| 3 | Background composition + polish | 1–2 hours |

**Total: ~1 day**

---

## Phase 1: Isometric Layout

### 1.1 Understand the isometric projection

Standard isometric: ~30° rotation on Y, ~35.264° tilt on X (so verticals stay vertical).

- **CSS approach**: Use `transform: perspective(1200px) rotateX(55deg) rotateZ(-30deg)` on a container.
- **Result**: The circular table reads as an ellipse tilted “toward” the viewer, with players around the rim.

### 1.2 Files to modify

- `council-table/src/components/Table.tsx`

### 1.3 Implementation steps

1. **Add a perspective wrapper**
   - Wrap the table in a div with `perspective: 1200px` (or `1000px`–`1500px`).
   - Add an inner div with `transform-style: preserve-3d` and the isometric transform.

2. **Adjust the table ellipse**
   - The table is currently circular (`borderRadius: 50%`, `inset: 10%`). In isometric view it will look like an ellipse—this is expected.
   - Optionally tweak `inset` or add `scaleX`/`scaleY` so the ellipse proportions look good from the new angle.

3. **Reposition players for isometric**
   - Current: `playerPosition(i, n)` uses polar coords, players sit on the rim.
   - In isometric, the “front” of the table is larger on screen than the “back.” You have two choices:
     - **Option A (simpler)**: Keep polar positions; they’ll look slightly uneven but acceptable.
     - **Option B (refined)**: Adjust positions so players are evenly distributed around the *visual* ellipse (project the 3D positions into 2D screen space).
   - Recommendation: Start with Option A; refine to B if the distribution feels off.

4. **Depth ordering (z-index)**
   - Players on the “back” half of the table should appear behind those on the “front.”
   - Compute a simple depth (e.g. `sin(angle)` or `top` from polar) and set `zIndex` or `translateZ` based on that so overlapping looks correct.

5. **Preserve interactions**
   - Ensure `onClick` and popover positioning still work. You may need to adjust `PlayerPopover` positioning since the visual layout changes (popover should still use logical coordinates).

---

## Phase 2: AI Image Generation

### 2.1 Choose an image API

Options (pick one):

| Provider | Pros | Cons |
|----------|------|------|
| **OpenAI DALL·E 3** | Good quality, simple API | Cost per image |
| **Replicate** (SDXL, etc.) | Many models | Need API key, async |
| **Vercel AI SDK** | Integrates with existing AI | Depends on provider |
| **Stability AI** | Good quality | Separate signup |

### 2.2 New / modified files

- `council-table/src/app/api/generate-scene-image/route.ts` (new)
- `council-table/src/app/api/scene/route.ts` (modify)
- `council-table/src/lib/ai/scene.ts` (modify, if you add a prompt helper)

### 2.3 Implementation steps

1. **Create the image-generation API route**
   - Accept `{ description, genre, setting }` (or reuse scene object).
   - Build a prompt, e.g.:
     ```
     Isometric view of [genre] scene: [description]. 
     Setting: [setting]. Ambient, atmospheric, no text. 
     Style: illustrated, game board aesthetic.
     ```
   - Call the chosen image API.
   - Return the image URL (or upload to Supabase Storage / Vercel Blob and return that URL).

2. **Integrate into scene generation**
   - In `POST /api/scene`, after `generateNextScene`:
     - Call your new `generate-scene-image` internally (or `fetch` your own route).
     - Wait for the URL (or run fire-and-forget if you prefer).
   - Set `session.currentScene.imageUrl = url` before `setSession`.

3. **Handle failures**
   - If image generation fails, keep `imageUrl` undefined and fall back to text-only (current behavior).
   - Optionally retry once or log for debugging.

4. **Environment variables**
   - Add `OPENAI_API_KEY` (or equivalent) for the image provider.

---

## Phase 3: Background Composition & Polish

### 3.1 Layer structure

Target DOM/layout:

```
[Outer container - full width/height]
  └─ [Background layer]
       └─ AI scene image (background-size: cover, low opacity or darkened)
  └─ [Table layer - isometric]
       └─ Rim + table surface + scene text overlay
       └─ Player avatars
```

### 3.2 Implementation steps

1. **Background layer**
   - If `scene?.imageUrl` exists, render an `img` or `div` with `backgroundImage` as the bottom layer.
   - Use `background-size: cover`, `background-position: center`.
   - Apply `opacity: 0.5`–`0.7` or a dark overlay so the table remains readable.
   - Use a blurred or gradient fade at the edges so the image doesn’t dominate.

2. **Scene text on table**
   - Keep the central scene description text.
   - If `imageUrl` exists, you can:
     - Shorten the text, or
     - Keep it as-is for accessibility and redundancy.
   - Ensure contrast is good (text shadow, backdrop blur, or darker overlay under the text).

3. **Genre theming**
   - Keep `genreGradients` for the table surface.
   - Optionally tint the background image by genre (e.g. amber for fantasy, cyan for sci-fi) via `filter: hue-rotate()` or an overlay.

4. **Loading state**
   - While scene is generating: show spinner (current behavior).
   - While *image* is generating (if done async): either show spinner until both are ready, or show text first and fade in the image when it arrives.

---

## File Change Summary

| File | Action |
|------|--------|
| `src/components/Table.tsx` | Add perspective wrapper, isometric transform, background layer, depth-aware player positioning |
| `src/app/api/scene/route.ts` | After generating scene, call image API and set `imageUrl` |
| `src/app/api/generate-scene-image/route.ts` | **New** – image generation endpoint |
| `src/types/index.ts` | `imageUrl` already exists – no change |
| `.env.local` | Add `OPENAI_API_KEY` or provider key |

---

## Dependencies to add

```bash
# Only if using OpenAI for images
npm install openai
```

(Or equivalent for Replicate, Stability, etc.)

---

## Testing Checklist

- [ ] Table renders in isometric view without distortion
- [ ] Players are distributed around the table
- [ ] Back players appear behind front players (correct overlap)
- [ ] Click-to-select and popover still work
- [ ] Scene text is readable
- [ ] When `imageUrl` exists, background image displays correctly
- [ ] When image fails, fallback to text-only works
- [ ] Loading states (scene + image) behave correctly
- [ ] Layout is responsive (aspect ratio preserved)

---

## Optional Enhancements (post-MVP)

1. **Image caching**: Store generated images by scene hash to avoid re-generation.
2. **Smooth transitions**: Fade in new background image when scene changes.
3. **Adjustable perspective**: Let users tweak `perspective` or tilt via a simple control.
4. **Refined player depth**: Implement Option B for mathematically even distribution around the visual ellipse.
