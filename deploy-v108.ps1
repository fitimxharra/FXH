# FXH CAM v108 one-time GitHub deployment helper (Windows PowerShell)
# Requires Git installed and authenticated to your GitHub account.
# Does not delete any existing repository files; keeps .woff2 files and other assets.
$ErrorActionPreference = 'Stop'
$repoUrl = 'https://github.com/fitimxharra/FXH.git'
$zipPath = Join-Path $PSScriptRoot 'FXH-CAM-v108-OLD-BLACK-LAYOUT-RESTORED.zip'
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Git was not found. Install Git for Windows and sign in to GitHub first.' }
if (-not (Test-Path -LiteralPath $zipPath)) { throw "ZIP not found next to script: $zipPath" }
$work = Join-Path ([System.IO.Path]::GetTempPath()) ("FXH-v108-" + [guid]::NewGuid().ToString('N').Substring(0,8))
$repo = Join-Path $work 'FXH'
$source = Join-Path $work 'v108'
New-Item -ItemType Directory -Force -Path $work, $source | Out-Null
Write-Host "Cloning $repoUrl ..."
& git clone --branch main --single-branch $repoUrl $repo
if ($LASTEXITCODE -ne 0) { throw 'Cannot clone repository. Check GitHub authentication.' }
Push-Location $repo
try {
    $backup = 'backup/pre-layout-restore-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
    & git branch $backup
    if ($LASTEXITCODE -ne 0) { throw 'Cannot create backup branch.' }
    & git push origin $backup
    if ($LASTEXITCODE -ne 0) { throw 'Cannot push backup branch. Aborting before changing main.' }
    Write-Host "Backup pushed to $backup"
    Expand-Archive -LiteralPath $zipPath -DestinationPath $source -Force
    $files = Get-ChildItem -LiteralPath $source -Recurse -File -Force
    foreach ($file in $files) {
        $relative = $file.FullName.Substring($source.Length).TrimStart('\','/')
        $target = Join-Path $repo $relative
        $directory = Split-Path -Parent $target
        if (-not (Test-Path -LiteralPath $directory)) { New-Item -ItemType Directory -Force -Path $directory | Out-Null }
        Copy-Item -LiteralPath $file.FullName -Destination $target -Force
    }
    & git add -A
    if ($LASTEXITCODE -ne 0) { throw 'git add failed.' }
    $status = & git status --porcelain
    if (-not $status) { Write-Host 'Files already match the restored layout. Nothing to commit.'; exit 0 }
    if (Test-Path -LiteralPath 'tests/test-films.cjs') {
        if (Get-Command node -ErrorAction SilentlyContinue) {
            & node tests/test-films.cjs
            if ($LASTEXITCODE -ne 0) { throw 'Film tests failed. Main was not updated.' }
        } else { Write-Warning 'Node.js is not installed; automated film tests were skipped.' }
    }
    & git commit -m 'Restore FXH CAM black Home layout while retaining v108 calibrated films'
    if ($LASTEXITCODE -ne 0) { throw 'Commit failed. Check git user.name/user.email.' }
    & git push origin main
    if ($LASTEXITCODE -ne 0) { throw "Push to main failed. Backup exists at $backup; changes remain in $repo" }
    Write-Host 'SUCCESS: Black Background Final Home restored, v108 films preserved.'
    Write-Host "Backup branch: $backup"
} finally { Pop-Location }
