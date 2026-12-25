# Series images

`png/day-01.png` … `png/day-30.png`: one 1080×1350 image per day (LinkedIn portrait size; also fine on X). `png/day-31.png` and later are bonus posts after the series (`days-4.mjs`).
They use the app's "Dusk" theme and fonts.

To change one, edit its entry in `days-1.mjs` (days 1–10), `days-2.mjs` (11–20) or `days-3.mjs` (21–30), then re-render it:

```bash
node build.mjs 7
```

`node build.mjs` with no number re-renders all 30. Needs Node and Chrome (or Edge), plus internet for the fonts.
