# Metropolis · 1927

[Explore the city](https://davidtphung.github.io/metropolis-1927/) · [Start at the Machine Hall](https://davidtphung.github.io/metropolis-1927/#3) · [Visit the dancer](https://davidtphung.github.io/metropolis-1927/#7)

An independent, real-time interpretation of Fritz Lang's *Metropolis* (1927). Eight walkable tableaux, procedural architecture, original character designs and a synthesized chamber score. No footage, actor likenesses, gallery images, original recordings or ripped models are bundled. The scene picker uses stills rendered from the 3D environments.

![Upper City](public/scene-1.webp)
![Machine Hall](public/scene-3.webp)

## Run locally

Use Node 22.12+ and a WebGL2 browser. The runtime assets are already in `public/`.

```sh
npm ci
npm run dev -- --port 5187
```

Visit http://localhost:5187/. Opening `index.html` directly will not work: JavaScript modules, compressed assets and decoder workers require HTTP. To preview an optimized build, run `npm run build` followed by `npm run preview`.

## Explore

- **Orbit**: drag to rotate and scroll or pinch to zoom. Press **O** or select the wordmark to reset.
- **Walk**: WASD, Shift for faster motion, drag to look. Touch devices have a virtual movement pad. A standard gamepad uses left stick for motion, right for looking and shoulder buttons for chapters. Movement is constrained to the level bounds; this is a free exploration camera without solid-object collision or stair physics.
- **Cinematic**: **C** starts a looping camera move around the subject. **H** toggles a clean view. **Esc** closes a dialog or restores orbit.
- Click a **+** to read a landmark, or use the circular map for the full list. Gold diamonds identify landmarks; the arrow shows camera direction. Select **Scenes**, a timeline diamond, or ← / → to travel. Share the resulting `#1`–`#8` URL.
- Select the speaker to enable the score. The sliders open print tint, motion, film grain, depth of field, quality and model inspection controls. **?** opens help. Reduced-motion preferences start the scenes paused and skip intertitles.
- **WebXR**: on an immersive-VR-capable HTTPS browser, choose *Settings → Enter VR*. This is an experimental standing view at the walk start, with headset tracking and native stereo rendering. Use the headset's system controls to exit. The desktop post-processing and HTML controls are not drawn in the headset.

## Source map

- `index.html`, `src/main.js`, `src/style.css` — accessible controls, scene routing, settings, loading, iris wipes and German intertitles.
- `src/scenes/city.js` — I: Upper City, ribbed tower, road and rail traffic, biplanes, searchlights. IV: Workers' City, elevator cages, clock plaza and instanced shift columns.
- `src/scenes/contrasts.js` — II: Eternal Gardens, flowing fountains and stadium. III: Machine Hall, pace dial, piston strokes, steam, workers and furnace transformation.
- `src/scenes/cathedral.js` — V: Catacombs and cathedral, sermon, Death and seven allegorical figures. VIII: flooded streets, stair chase, bell and reconciliation.
- `src/scenes/laboratory.js` — VI: Rotwang's house, induction coils and lightning. VII: articulated metal dancer, rising rings and transformation.
- `src/world.js` — asset loaders, instanced primitives, environment reflections, atmospheric fog, key light and resource teardown.
- `src/film.js` — WebGL2 frame and depth targets, quarter-resolution bloom, screen-space depth occlusion and focus sampling, chromatic fringing, highlight rolloff, vignette, grain and tint.
- `src/navigation.js` — camera modes, inputs and procedural floor plans. `src/score.js` — original Web Audio passacaglia with synthesized string and horn voices and a spatial bell at the primary landmark.

## Regenerate assets and stills

```sh
npm run assets
npx playwright install chromium
npm run build
npm run preview -- --host 127.0.0.1 --port 4187
```

In a second terminal:

```sh
SITE=http://127.0.0.1:4187/ npm test -- --stills
npm run build
SITE=http://127.0.0.1:4187/ npm test
```

`tools/sky.mjs` synthesizes a wrapped cloud panorama from seeded octave noise. `tools/assets.mjs` builds a biplane from Three.js primitives, bakes directional skylight into vertex colors, writes Draco-compressed `zephyr.glb`, bakes recess shading into `faience.ktx2` with Basis ETC1S mipmaps, and copies the Three.js WebAssembly decoders. No Blender, external asset account or runtime CDN is needed. The remaining shapes are constructed by each level builder, using positive Y up and metres as approximate units. Add fixed objects with `w.box`, `w.cyl`, `w.rod`, `w.ball` or `w.ring`; use `w.scene.add` and `w.tick` for moving objects. Add landmarks with `w.hot` and return camera positions, fog density and walk bounds.

`tools/journey.mjs` checks all chapters in Chromium and, in normal mode, exercises the picker, inspector, sound, map, camera modes and mobile layout. Test frames go to the ignored `proof/` directory; `--stills` updates `public/scene-*.webp`. Use the preview server for capture to avoid Vite reloading when thumbnails change.

## Rendering and deployment

60 fps is a target, not a hardware guarantee. Low quality is the touch default: 68% pixel dimensions, simplified post-processing and no shadow maps. Medium uses native CSS pixels, cached 1024px key shadows and full post-processing. High raises the pixel ratio up to 1.5 and uses a 2048px shadow map. Distant planes use a lower-detail mesh. Geometry and texture batches reduce draw calls. Static lighting is baked selectively into the plane and facade assets; the scene does not use offline global illumination.

`npm run deploy` builds the site and publishes only `dist/` to the `gh-pages` branch of the configured `origin`. Enable GitHub Pages from that branch's root. Vite uses relative URLs for project sites. Push source commits separately.

## References and licenses

Visual references: [StillsLab](https://stillslab.com/gallery/metropolis) and [MovieStillsDB](https://www.moviestillsdb.com/movies/metropolis-i17136). Interface typography follows the former's system-sans hierarchy. Intertitles use Cinzel and Cormorant Garamond (SIL Open Font License). Icons: [Lucide](https://lucide.dev/license). Three.js is MIT licensed. The bundled [Draco](https://github.com/google/draco) and [Basis Universal](https://github.com/BinomialLLC/basis_universal) decoders are distributed under Apache-2.0, via Three.js.
