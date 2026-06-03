#Requires -Version 5.1
<#
.SYNOPSIS
    STI Plant Portal Server - Interactive Setup / Configuration Wizard (Windows)

.DESCRIPTION
    Configures the Server by writing appsettings.Production.json,
    then optionally installs and starts the STI.PlantPortal.Server Windows Service.

    Automatically copies deployment files to C:\StiPlantPortal (or custom -InstallDir).
    If STI.PlantPortal.Server is running, it will be stopped before copy and restarted after.

    Run as Administrator.
#>

param(
    [string]$InstallDir = 'C:\StiPlantPortal'
)

$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'STI Plant Portal Setup'

# --- Helper functions ---------------------------------------------------------
function Write-Banner {
    Write-Host ''
    Write-Host '================================================================' -ForegroundColor Cyan
    Write-Host '|     STI Plant Portal - Setup and Configuration               |' -ForegroundColor Cyan
    Write-Host '================================================================' -ForegroundColor Cyan
    Write-Host ''
}

function Read-Input {
    param(
        [string]$Prompt,
        [string]$Default = '',
        [switch]$IsPassword
    )
    $display = if ($Default) { "$Prompt [$Default]" } else { $Prompt }
    Write-Host "  $display : " -NoNewline -ForegroundColor White
    if ($IsPassword) {
        $secure = Read-Host -AsSecureString
        $plain  = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
                    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
        if ([string]::IsNullOrWhiteSpace($plain)) { return $Default }
        return $plain
    }
    $val = Read-Host
    if ([string]::IsNullOrWhiteSpace($val)) { return $Default }
    return $val.Trim()
}

function Read-YesNo {
    param([string]$Prompt, [bool]$Default = $true)
    $hint = if ($Default) { 'Y/n' } else { 'y/N' }
    Write-Host "  $Prompt [$hint] : " -NoNewline -ForegroundColor White
    $val = Read-Host
    if ([string]::IsNullOrWhiteSpace($val)) { return $Default }
    return $val -match '^[Yy]'
}

function Write-Section {
    param([string]$Title)
    Write-Host ''
    $line = '-- ' + $Title + ' ' + ('-' * [math]::Max(0, 55 - $Title.Length))
    Write-Host $line -ForegroundColor DarkCyan
}

function Write-OK   { param([string]$Msg) Write-Host "  [OK] $Msg" -ForegroundColor Green }
function Write-Warn { param([string]$Msg) Write-Host "  [!!] $Msg" -ForegroundColor Yellow }
function Write-Err  { param([string]$Msg) Write-Host "  [XX] $Msg" -ForegroundColor Red }

function Show-ServiceStartDiagnostics {
    param(
        [string]$ServiceName,
        [string]$ExePath
    )

    Write-Warn "Service '$ServiceName' did not start."
    Write-Host '  Recent service/application errors:' -ForegroundColor Yellow

    try {
        Get-WinEvent -FilterHashtable @{ LogName = 'Application'; StartTime = (Get-Date).AddMinutes(-10) } -MaxEvents 20 -ErrorAction Stop |
            Where-Object {
                $_.ProviderName -in @($ServiceName, '.NET Runtime', 'Application Error', 'Windows Error Reporting') -or
                $_.Message -like "*$ServiceName*" -or
                $_.Message -like '*STI.PlantPortal.Api*'
            } |
            Select-Object -First 5 |
            ForEach-Object {
                $firstLine = $_.Message.Split([Environment]::NewLine)[0]
                Write-Host "  - $($_.TimeCreated) [$($_.ProviderName)] $firstLine" -ForegroundColor DarkYellow
            }
    } catch {
        Write-Warn "Could not read Application event log: $($_.Exception.Message)"
    }

    Write-Host ''
    Write-Host '  To debug manually, run:' -ForegroundColor DarkGray
    Write-Host "    `$env:ASPNETCORE_ENVIRONMENT = 'Production'" -ForegroundColor DarkGray
    Write-Host "    & `"$ExePath`"" -ForegroundColor DarkGray
}

function Get-PrimaryIPv4 {
    try {
        $defaultRoute = Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue |
            Sort-Object RouteMetric |
            Select-Object -First 1
        if ($defaultRoute) {
            $ip = Get-NetIPAddress -InterfaceIndex $defaultRoute.InterfaceIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue |
                Where-Object {
                    $_.IPAddress -and
                    $_.IPAddress -notlike '169.254.*' -and
                    $_.IPAddress -ne '127.0.0.1'
                } |
                Select-Object -ExpandProperty IPAddress -First 1
            if ($ip) { return $ip }
        }
    } catch { }

    try {
        $fallbackIp = [System.Net.Dns]::GetHostAddresses($env:COMPUTERNAME) |
            Where-Object {
                $_.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and
                $_.IPAddressToString -ne '127.0.0.1' -and
                $_.IPAddressToString -notlike '169.254.*'
            } |
            Select-Object -ExpandProperty IPAddressToString -First 1
        if ($fallbackIp) { return $fallbackIp }
    } catch { }

    return '127.0.0.1'
}

# --- Check Administrator privileges -------------------------------------------
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
             [Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Err 'This script must be run as Administrator.'
    Write-Host "  Right-click PowerShell and select 'Run as administrator'" -ForegroundColor Yellow
    exit 1
}

# --- Stop existing service if running -----------------------------------------
$svcName = 'STI.PlantPortal.Server'
$existingSvc = Get-Service -Name $svcName -ErrorAction SilentlyContinue
if ($existingSvc -and $existingSvc.Status -eq 'Running') {
    Write-Host "  Stopping $svcName service before reconfiguration..." -ForegroundColor Yellow
    Stop-Service -Name $svcName -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 3
    Write-OK "$svcName stopped."
}

# --- Deploy to install directory ----------------------------------------------
$SourceDir       = $PSScriptRoot
$resolvedSource  = (Resolve-Path $SourceDir).Path.TrimEnd('\')
$resolvedInstall = $InstallDir.TrimEnd('\')

if ($resolvedSource -ne $resolvedInstall) {
    Write-Host ''
    Write-Host "  Deploying package to $InstallDir ..." -ForegroundColor Yellow
    if (-not (Test-Path $InstallDir)) {
        New-Item -ItemType Directory -Force $InstallDir | Out-Null
    }
    robocopy $resolvedSource $resolvedInstall /E /IS /IT /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
    if ($LASTEXITCODE -gt 7) {
        Write-Err 'Copy failed. Check folder permissions.'
        exit 1
    }
    Write-OK "Package deployed to $InstallDir"
}

$SetupDir    = $InstallDir
$ServerDir   = Join-Path $SetupDir 'server'
$AppSettings = Join-Path $ServerDir 'appsettings.Production.json'
$Executable  = Join-Path $ServerDir 'STI.PlantPortal.Api.exe'

if (-not (Test-Path $ServerDir)) {
    Write-Err "Cannot find 'server' folder at: $ServerDir"
    Write-Host '  Make sure the dist package contains a server/ subfolder.' -ForegroundColor Yellow
    exit 1
}

Write-Banner
Write-Host "  Install Dir : $InstallDir" -ForegroundColor Gray

# --- Load existing Production overrides (if any) -----------------------------
$cfg = @{}
if (Test-Path $AppSettings) {
    try {
        $existing = Get-Content $AppSettings -Raw | ConvertFrom-Json
        $cfg = @{
            ApiPort   = $existing.Urls -replace 'http://\*:', ''
            DbConn    = $existing.ConnectionStrings.DefaultConnection
            JwtKey    = $existing.Jwt.Key
        }
    } catch {
        Write-Warn 'Could not parse existing appsettings.Production.json - will use defaults.'
    }
}

# --- Defaults ----------------------------------------------------------------
$def_port       = if ($cfg.ApiPort)     { $cfg.ApiPort }     else { '2016' }
$def_dbconn     = if ($cfg.DbConn)      { $cfg.DbConn }      else { 'Data Source=plantportal.db' }
$def_jwtkey     = if ($cfg.JwtKey)      { $cfg.JwtKey }      else { "STI.PlantPortal.SigningKey.$(Get-Random -Maximum 99999).ReplaceInProduction" }
$hostIp         = Get-PrimaryIPv4

# --- Interactive prompts -----------------------------------------------------
Write-Section 'Server Settings'
Write-Host '  (Press Enter to keep current/default value)'
Write-Host ''

# API Port
do {
    $apiPort   = Read-Input 'API Server Port' $def_port
    $portInUse = $false
    try {
        $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, [int]$apiPort)
        $listener.Start()
        $listener.Stop()
    } catch {
        $proc = Get-NetTCPConnection -LocalPort ([int]$apiPort) -ErrorAction SilentlyContinue | Select-Object -First 1
        $procName = ''
        if ($proc) {
            $procName = (Get-Process -Id $proc.OwningProcess -ErrorAction SilentlyContinue).ProcessName
        }
        if ($procName -eq 'STI.PlantPortal.Api') {
            Write-Warn "Port $apiPort is used by STI.PlantPortal.Server (will be restarted). OK."
        } else {
            $portInUse = $true
            $ownerInfo = if ($procName) { " (used by: $procName)" } else { '' }
            Write-Err "Port $apiPort is already in use$ownerInfo. Please choose a different port."
        }
    }
} while ($portInUse)

# Database connection
$dbConn = Read-Input 'Database Connection String' $def_dbconn

Write-Host ''
$changeJwt = Read-YesNo 'Change JWT signing key (recommended for production)?' $false
$jwtKey    = $def_jwtkey
if ($changeJwt) {
    $jwtKey = Read-Input 'JWT Signing Key (min 32 chars)' $def_jwtkey -IsPassword
}

# --- Build appsettings.Production.json ----------------------------------------
Write-Section 'Writing Configuration'

$production = [ordered]@{
    Urls = "http://*:$apiPort"
    ConnectionStrings = [ordered]@{
        DefaultConnection = $dbConn
    }
    Jwt = [ordered]@{
        Key      = $jwtKey
        Issuer   = 'STI.PlantPortal'
        Audience = 'STI.PlantPortal.Admin'
    }
    AllowedHosts = '*'
}

$productionJson = $production | ConvertTo-Json -Depth 10
Set-Content -Path $AppSettings -Value $productionJson -Encoding UTF8
Write-OK "Written: $AppSettings"

# --- Windows Service management -----------------------------------------------
Write-Section 'Windows Service'

$existingService = Get-Service -Name $svcName -ErrorAction SilentlyContinue

if ($null -eq $existingService) {
    $installService = Read-YesNo "Install '$svcName' as a Windows Service?" $true
    if ($installService) {
        if (-not (Test-Path $Executable)) {
            Write-Err "Executable not found: $Executable"
            Write-Warn 'Run build.ps1 first to generate the package.'
        } else {
            sc.exe create $svcName binPath= "`"$Executable`"" start= auto DisplayName= 'STI Plant Portal Server' | Out-Null
            sc.exe description $svcName 'STI Plant Portal software applications launcher and portal manager service' | Out-Null
            Write-OK "Service '$svcName' installed (auto-start)."
        }
    }
} else {
    Write-OK "Service '$svcName' already exists (Status: $($existingService.Status))."

    # Always update binPath on existing service
    sc.exe config $svcName binPath= "`"$Executable`"" | Out-Null
    Write-OK "Updated service binPath to $Executable"

    if ($existingService.Status -eq 'Running') {
        $restart = Read-YesNo 'Restart service to apply new configuration?' $true
        if ($restart) {
            try {
                Write-Host '  Stopping service...'
                Stop-Service -Name $svcName -Force
                Start-Sleep -Seconds 3
                Write-Host '  Starting service...'
                Start-Service -Name $svcName
                Write-OK 'Service restarted.'
            } catch {
                Write-Err "Cannot restart service '$svcName': $($_.Exception.Message)"
                Show-ServiceStartDiagnostics $svcName $Executable
                exit 1
            }
        }
    }
}

$svcAfterSetup = Get-Service -Name $svcName -ErrorAction SilentlyContinue
if ($null -ne $svcAfterSetup) {
    sc.exe config $svcName start= auto | Out-Null
    Write-OK "Service '$svcName' startup mode set to Automatic."
}

# Start if not running and service exists
$svc = Get-Service -Name $svcName -ErrorAction SilentlyContinue
if ($null -ne $svc -and $svc.Status -ne 'Running') {
    $startNow = Read-YesNo "Start '$svcName' service now?" $true
    if ($startNow) {
        try {
            Start-Service -Name $svcName
            Start-Sleep -Seconds 2
            $svc.Refresh()
            if ($svc.Status -eq 'Running') {
                Write-OK 'Service is running.'
            } else {
                Show-ServiceStartDiagnostics $svcName $Executable
            }
        } catch {
            Write-Err "Cannot start service '$svcName': $($_.Exception.Message)"
            Show-ServiceStartDiagnostics $svcName $Executable
            exit 1
        }
    }
}

# --- Summary ------------------------------------------------------------------
Write-Section 'Setup Complete'
Write-Host ''
Write-Host '  ===============================================================' -ForegroundColor Green
Write-Host '  Ứng dụng đã được cài đặt và đang chạy thành công!' -ForegroundColor Green
Write-Host "    -> Local:   http://localhost:$apiPort" -ForegroundColor Green
Write-Host "    -> Public: http://${hostIp}:$apiPort" -ForegroundColor Green
Write-Host '  ===============================================================' -ForegroundColor Green
Write-Host ''
Write-Host "  Config File   : $AppSettings"              -ForegroundColor Gray
Write-Host ''
Write-Host '  To manage the service:' -ForegroundColor DarkGray
Write-Host "    Start-Service   $svcName" -ForegroundColor DarkGray
Write-Host "    Stop-Service    $svcName" -ForegroundColor DarkGray
Write-Host "    Restart-Service $svcName" -ForegroundColor DarkGray
Write-Host ''
Write-Host '  To view service logs:' -ForegroundColor DarkGray
Write-Host "    Get-EventLog -LogName Application -Source $svcName -Newest 20" -ForegroundColor DarkGray
Write-Host ''
Write-Host '  To run manually (without Service):' -ForegroundColor DarkGray
Write-Host "    `$env:ASPNETCORE_ENVIRONMENT = 'Production'" -ForegroundColor DarkGray
Write-Host "    & `"$Executable`"" -ForegroundColor DarkGray
Write-Host ''
