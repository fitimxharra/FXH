FXH CAM v108 — FILM COLOR CALIBRATION
21 November 2026

BAZA
- v107 responsive Home (INSTANT / 35MM / VHS), Gallery, Lab, VHS and local image storage preserved.
- Only film color processing, film preset parameters, and offline comparison tests changed.
- No previous Gallery data is intentionally reset or cleared.

12 PRESETS (contrast / saturation / warmth / grain / fade / shadowLift)
Negative                  0 /   0 /   0 /  4 / 0 / 0
Kodak Gold 200            6 /  12 /   6 /  6 / 2 / 5
Agfa Vista 200            5 /   8 /   3 /  6 / 2 / 7
Fuji 400H                 1 /   4 /  -2 /  5 / 5 / 8
CineStill 800T            8 /   6 /  -8 / 16 / 3 / 5
Kodak Tri-X 400          18 /-100 /   0 / 22 / 2 / 4
Kodak Portra 800          6 /   3 /   3 /  9 / 3 / 9
Fuji Velvia 50           18 /  34 /   0 /  3 / 0 / 0
Kodak Ektachrome          7 /  14 /   0 /  3 / 0 / 2
Lomography Redscale 100   6 /  12 /  32 / 10 / 5 / 5
LomoChrome Purple         5 /  15 /   0 /  8 / 3 / 3
LomoChrome Turquoise      6 /  12 /   0 /  8 / 2 / 3

PËRMIRËSIMET
1) Gama tonale: 256-point LUT individual per channel, shadow toe and highlight shoulder.
2) Agfa: no blue/cyan global overlay, lower saturation, elevated shadows, smoother highlights.
3) Ektachrome: neutral daylight slide look, more realistic fine grain and vividness.
4) Portra/Fuji: improved shadows, restrained color cast, skin-range saturation protection.
5) Velvia: vibrant colors without global green overlay.
6) CineStill: cool RGB response and retained red halation around bright lights.
   IMPORTANT: Sensor-level, physically accurate 3200K tungsten WB is NOT possible
   without device-supported WB controls; this is an artistic approximation.
7) LomoChrome Purple and Turquoise: hue-selective HSV sector transforms instead
   of global hue rotation. They intentionally alter skin/skies (experimental film).
8) Redscale: hue/color response changes according to the camera ISO dial and
   simulated exposure. The source preset name 'Redscale 100' is unchanged until
   naming can be confirmed with the product owner.
9) Film Lab: same calibrated color engine is available when changing the film.
10) Camera live preview: SVG per-channel tone curves track the new film engine;
    highly selective color-shifting films can still differ slightly from final JPG.

KONTROLLET
- node tests/test-films.cjs       (12-film offline numerical tests)
- Open /film-test.html after deployment. Load the same scene/photo and inspect
  all 12 results together. Export a labeled 12-panel PNG comparison.
- The automated tests cannot replace real photographs from the user's phone.

DEPLOYMENT (GitHub / Hostinger)
- Install this over the CURRENT v107 site without deleting the existing assets.
- ZIP omits the bundled .woff2 font files from the previous upload. Keep existing
  /assets/*.woff2 files on hosting for identical typography; on a brand-new
  empty host the fallback fonts will be used until you supply licensed fonts.
- The SW cache was updated to v108. Open the app anew after deployment; do not
  clear website storage because your Gallery may contain locally saved photos.
- beta-status.json, original payment conditions and personal settings are not
  modified by this build.

LIMITATIONS
- This is a beta calibration, not spectral film simulation or manufacturer LUT.
- White balance cannot be locked universally through mobile Web APIs.
- Manual photo tests on Android Chrome and iOS Safari with exposure locked remain
  essential for final approval (daylight and indoor tungsten, 12 films each).
- Captures already processed by older versions do not have a retained ungraded RAW.
