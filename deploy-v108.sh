#!/usr/bin/env bash
# FXH CAM v108 deployment helper (macOS/Linux/Git Bash)
# Requires git + unzip, with GitHub authentication already configured.
# Existing repository files (including fonts) are preserved.
set -euo pipefail
repo_url='https://github.com/fitimxharra/FXH.git'
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
zip_path="$script_dir/FXH-CAM-v108-OLD-BLACK-LAYOUT-RESTORED.zip"
for cmd in git unzip; do command -v "$cmd" >/dev/null || { echo "Missing $cmd" >&2; exit 1; }; done
[[ -f "$zip_path" ]] || { echo "ZIP not found: $zip_path" >&2; exit 1; }
work="$(mktemp -d "${TMPDIR:-/tmp}/fxh-v108.XXXXXXXX")"
repo="$work/FXH"
git clone --branch main --single-branch "$repo_url" "$repo"
cd "$repo"
backup="backup/pre-layout-restore-$(date +%Y%m%d-%H%M%S)"
git branch "$backup"
git push origin "$backup" || { echo 'Backup branch push failed; main not changed.' >&2; exit 1; }
echo "Backup: $backup"
unzip -q -o "$zip_path" -d "$repo"
git add -A
if git diff --cached --quiet; then echo 'Already at v108; nothing to commit.'; exit 0; fi
if command -v node >/dev/null && [[ -f tests/test-films.cjs ]]; then node tests/test-films.cjs; else echo 'Node.js film test skipped (Node not installed).'; fi
git commit -m 'Restore FXH CAM black Home layout while retaining v108 calibrated films'
git push origin main
echo 'SUCCESS: Black Background Final Home restored, v108 films preserved.'
echo "Backup branch: $backup"
