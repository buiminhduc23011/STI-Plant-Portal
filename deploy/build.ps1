param(
    [string]$OutputDir     = '',
    [string]$Configuration = 'Release',
    [switch]$SelfContained,
    [string]$Runtime       = 'win-x64',
    [switch]$NoZip
)

$ErrorActionPreference = 'Stop'

# --- Resolve paths ------------------------------------------------------------
$ScriptDir    = $PSScriptRoot                           # deploy/
$RepoRoot     = $ScriptDir | Split-Path -Parent         # repository root
$FrontendPath = Join-Path $RepoRoot 'src\STI.PlantPortal.Web'
$BackendPath  = Join-Path $RepoRoot 'src\STI.PlantPortal.Api'

# --- Auto-detect App Name & Version -------------------------------------------
$AppName = 'STI-Plant-Portal'
$Version = 'v1.0.2'
$AppSettingsPath = Join-Path $BackendPath 'appsettings.json'
if (Test-Path $AppSettingsPath) {
    try {
        $json = Get-Content $AppSettingsPath -Raw | ConvertFrom-Json
        if ($json.PortalInfo.Version) {
            $Version = $json.PortalInfo.Version.Trim()
        }
    } catch { }
}

# --- Resolve Output Directory -------------------------------------------------
if (-not $OutputDir) {
    $OutputDir = "$AppName-$Version"
}

$OutPath      = if ([System.IO.Path]::IsPathRooted($OutputDir)) { $OutputDir } else { Join-Path $RepoRoot $OutputDir }
$ServerOut    = Join-Path $OutPath 'server'
$WebDest      = Join-Path $ServerOut 'wwwroot'
$ZipPath      = "$OutPath.zip"

Write-Host ''
Write-Host '========================================================' -ForegroundColor Cyan
Write-Host '|    STI Plant Portal - Build and Package Script       |' -ForegroundColor Cyan
Write-Host '========================================================' -ForegroundColor Cyan
Write-Host ''
Write-Host "  Repo        : $RepoRoot"
Write-Host "  App Name    : $AppName"
Write-Host "  Version     : $Version"
Write-Host "  Output Dir  : $OutPath"
if (-not $NoZip) {
    Write-Host "  ZIP Archive : $ZipPath"
}
Write-Host "  Config      : $Configuration"
if ($SelfContained) {
    Write-Host "  Mode        : Self-contained ($Runtime)"
} else {
    Write-Host '  Mode        : Framework-dependent'
}
Write-Host ''

# --- Step 1 : Build React frontend -------------------------------------------
Write-Host '[1/5] Building React frontend...' -ForegroundColor Yellow

Push-Location $FrontendPath
try {
    if (-not (Test-Path 'node_modules')) {
        Write-Host '      Installing npm dependencies (this may take a while)...'
        pnpm install
        if ($LASTEXITCODE -ne 0) {
            # fallback to npm if pnpm is not installed/fails
            npm install
        }
    }
    # Run build script
    pnpm run build
    if ($LASTEXITCODE -ne 0) {
        npm run build
        if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed' }
    }
    Write-Host '      Frontend build complete.' -ForegroundColor Green
} finally {
    Pop-Location
}

# --- Step 2 : Publish .NET backend -------------------------------------------
Write-Host ''
Write-Host '[2/5] Publishing .NET backend...' -ForegroundColor Yellow

if (Test-Path $ServerOut) { Remove-Item $ServerOut -Recurse -Force }

$publishArgs = @(
    'publish', $BackendPath,
    '-c', $Configuration,
    '-o', $ServerOut
)

if ($SelfContained) {
    $publishArgs += '--self-contained', 'true', '-r', $Runtime
} else {
    $publishArgs += '--self-contained', 'false'
}

dotnet @publishArgs
if ($LASTEXITCODE -ne 0) { throw 'dotnet publish failed' }
Write-Host '      Backend publish complete.' -ForegroundColor Green

# --- Step 3 : Embed frontend into wwwroot ------------------------------------
Write-Host ''
Write-Host '[3/5] Embedding frontend into server/wwwroot...' -ForegroundColor Yellow

$FrontendBuild = Join-Path $FrontendPath 'dist'
if (-not (Test-Path $FrontendBuild)) {
    throw "React build output not found at: $FrontendBuild. Ensure 'npm run build' succeeded."
}

New-Item -ItemType Directory -Force -Path $WebDest | Out-Null
Copy-Item -Path (Join-Path $FrontendBuild '*') -Destination $WebDest -Recurse -Force

Write-Host '      Frontend embedded.' -ForegroundColor Green

# --- Step 4 : Copy scripts and GUIDE -----------------------------------------
Write-Host ''
Write-Host '[4/5] Copying deployment scripts...' -ForegroundColor Yellow

foreach ($file in @('deploy.ps1', 'setup.ps1', 'GUIDE.md')) {
    $src = Join-Path $ScriptDir $file
    if (Test-Path $src) {
        Copy-Item $src -Destination $OutPath -Force
        Write-Host "      Copied $file" -ForegroundColor DarkGray
    } else {
        Write-Warning "Script not found, skipping: $src"
    }
}

# --- Step 5 : Create ZIP archive package -------------------------------------
if (-not $NoZip) {
    Write-Host ''
    Write-Host '[5/5] Creating release ZIP archive...' -ForegroundColor Yellow
    if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }
    Compress-Archive -Path (Join-Path $OutPath '*') -DestinationPath $ZipPath -Force
    Write-Host "      Archive created: $ZipPath" -ForegroundColor Green
}

Write-Host ''
Write-Host '========================================================' -ForegroundColor Green
Write-Host '|               BUILD COMPLETE!                        |' -ForegroundColor Green
Write-Host '========================================================' -ForegroundColor Green
Write-Host ''
Write-Host "  Package Folder   : $OutPath"
if (-not $NoZip) {
    Write-Host "  ZIP Archive      : $ZipPath"
}
Write-Host ''
Write-Host '  Folder structure:' -ForegroundColor Cyan
Write-Host "    $OutputDir/"
Write-Host '    |-- server/'
Write-Host '    |   |-- STI.PlantPortal.Api.exe'
Write-Host '    |   |-- appsettings.json'
Write-Host '    |   \-- wwwroot/'
Write-Host '    |       \-- index.html  (React SPA)'
Write-Host '    |-- deploy.ps1'
Write-Host '    |-- setup.ps1'
Write-Host '    \-- GUIDE.md'
Write-Host ''
Write-Host '  Next steps:' -ForegroundColor Cyan
Write-Host ("    cd `"$OutPath`"")
Write-Host '    powershell -ExecutionPolicy Bypass -File deploy.ps1'
Write-Host ''
