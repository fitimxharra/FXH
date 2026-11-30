FXH CAM v105 — NEW HOMEPAGE + UNIFIED BOTTOM NAVIGATION
14 November 2026

BASED ON: FXH-CAM-FINAL-ONLINE-14-11-2026-v104.zip

WHAT CHANGED
- Homepage redesigned using the visual reference you supplied: dark analog
  atmosphere, FXH logo, "Make moments timeless" headline, three cameras,
  live 35MM / INSTANT / VHS selector, three image cards and a feedback banner.
- The three mode cards have the same size, type hierarchy and layout, while
  keeping mode colors: INSTANT cyan, 35MM film gold, VHS red.
- HOME / GALLERY / LAB / PROFILE now use one shared 4-button navigation
  layout on every screen: equal widths, icons, labels, heights and spacing.
  The cream background and active-color accents are consistent throughout.
- Camera shutter and buttons are kept above the new 72px navigation bar,
  so the footer does not cover the controls.
- Existing v104 features (photo Gallery, Lab, film filters, VHS with audio,
  MP4/WebM handling, iOS/Safari compatibility, storage, feedback, profiles)
  were retained; there is no photo-storage reset or migration change in v105.
- Service-worker cache renamed to v105 so the new images/CSS/JS are refreshed.

DEPLOY TO GITHUB PAGES / HOSTINGER
1. Back up the current site's files first (optional but recommended).
2. Upload the CONTENTS of this ZIP, keeping folder names and paths exactly
   as supplied. The index.html MUST be in the web site's root folder.
3. Replace the old files with matching names; do NOT delete assets/, images/
   or sounds/, and do not delete files that store user data on the server.
4. Wait for publishing. Refresh the site normally if the old layout appears;
   if you are running the installed PWA, close and reopen it to pick up v105.
5. Do NOT click "Clear site data" / "Clear storage" to refresh. Gallery
   photos and recorded videos may live locally on the user's device.

NOTE: The v104 Public Beta expiration settings were not modified because
this is a visual/navigation update only.

FILES ADDED
assets/v105-premium.css
assets/v105-hero-cameras.webp
assets/v105-instant-card.webp
assets/v105-35mm-card.webp
assets/v105-vhs-card.webp

FILES UPDATED
assets/app.js
index.html
sw.js
