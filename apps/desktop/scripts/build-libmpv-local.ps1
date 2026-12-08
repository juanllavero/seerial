# Builds libmpv for Windows with the patches of scripts/mpv-patches in a Docker container (same
# image and recipe as shinchiro/mpv-winbuild-cmake). The first run builds the whole toolchain;
# later runs only recompile what changed, in a few minutes, because the build directory lives
# in the Docker volume 'mpvbuild'.
#
#   pwsh apps/desktop/scripts/build-libmpv-local.ps1 [-WorkDir 'F:\MPV Build'] [-Install]
#
# -Install also puts the result in src-tauri/lib (fetch-libmpv-windows.ps1 -Archive).
param(
  [string]$WorkDir = 'F:\MPV Build',
  [string]$Image = 'ghcr.io/shinchiro/archlinux:latest',
  [string]$Volume = 'mpvbuild',
  [switch]$Install
)
$ErrorActionPreference = 'Stop'

docker info *> $null
if ($LASTEXITCODE -ne 0) { throw 'Docker is not running: start Docker Desktop first' }

$out = Join-Path $WorkDir 'out'
New-Item -ItemType Directory -Force -Path $out | Out-Null
$patches = (Resolve-Path (Join-Path $PSScriptRoot 'mpv-patches')).Path
$inner = (Resolve-Path (Join-Path $PSScriptRoot 'build-libmpv-inner.sh')).Path

docker volume create $Volume | Out-Null
docker pull $Image
if ($LASTEXITCODE -ne 0) { throw "Could not pull $Image" }

# Windows PowerShell 5.1 turns what a native command writes to stderr into errors
$ErrorActionPreference = 'Continue'
docker run --rm `
  -v "${Volume}:/work" `
  -v "${patches}:/patches:ro" `
  -v "${inner}:/build.sh:ro" `
  -v "${out}:/out" `
  --cpuset-cpus=0-9 -e NINJA_J=3 `
  $Image bash /build.sh 2>&1 | ForEach-Object { "$_" } | Tee-Object -FilePath (Join-Path $WorkDir 'build.log')
$ErrorActionPreference = 'Stop'
if ($LASTEXITCODE -ne 0) { throw "Build failed: see $WorkDir\build.log" }

$archive = Get-ChildItem $out -Filter 'mpv-dev-x86_64-*.7z' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $archive) { throw "No mpv-dev archive in $out" }
Write-Host "Built: $($archive.FullName)"
if ($Install) {
  & (Join-Path $PSScriptRoot 'fetch-libmpv-windows.ps1') -Archive $archive.FullName -Force
}
