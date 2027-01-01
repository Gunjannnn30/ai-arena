# 3D Graphics & Accessibility Notes

## Procedural Geometry (Zero External Assets)
- **Connect Four Studio Board:** Built using `THREE.Shape` with circular hole cutouts extruded via `THREE.ExtrudeGeometry`, beveled rims, machined aluminum stand legs, and a subtle cyan base rail.
- **CVD-Safe Pieces:** Player 1 discs use violet (`#6D5EF9`) with a raised hollow ring emblem. Player 2 discs use warm amber (`#F5B942`) with a raised rotated diamond emblem. Players remain distinguishable without relying on hue alone.
- **Isometric GridWorld:** Raised rounded tiles color- and height-coded by type (obstacle walls, goal beacon, bonus octahedron, hazard tiles, path trail, glowing agent sphere).

## Performance & Fallback Controls
- Lazy-loaded via `next/dynamic(..., { ssr: false })` — zero Three.js in SSR HTML.
- Bounded pixel ratio `dpr={[1, 1.5]}`.
- Geometry disposal on unmount and `webglcontextlost` listener offering instant fallback to the 2D board.
- Full `prefers-reduced-motion` support + manual Reduced Motion toggle in Settings.
- Complete accessible 2D boards with ARIA grids, live move announcements, and keys `1–7` shortcuts.
