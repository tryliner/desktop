[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Installer,
    [Parameter(Mandatory)][string]$Version
)

$ErrorActionPreference = 'Stop'
if (-not $IsWindows -or $env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'Only run this smoke test on a fresh GitHub-hosted Windows runner.'
}

$root = Join-Path $env:LOCALAPPDATA 'Programs\Liner GPUI'
$app = Join-Path $root 'liner.exe'
$uninstall = Join-Path $root 'unins000.exe'
$link = Join-Path ([Environment]::GetFolderPath('Programs')) 'Liner GPUI.lnk'
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\LinerGPUI_is1'
$profileDir = Join-Path $env:APPDATA 'com.hkamori.liner'
$marker = Join-Path $profileDir 'installer-test.txt'
$token = [guid]::NewGuid().ToString()
foreach ($path in @($root, $link, $key, $profileDir)) {
    if (Test-Path -LiteralPath $path) { throw "Existing Liner data: $path" }
}

function Invoke-Setup([string]$Path, [string[]]$Options) {
    $process = Start-Process -FilePath $Path -ArgumentList $Options -PassThru -Wait
    if ($process.ExitCode -ne 0) { throw "$Path exited with $($process.ExitCode)" }
}

function Test-Install {
    foreach ($path in @($app, $uninstall, $link, $key, (Join-Path $root 'LICENSE'), (Join-Path $root 'Montserrat-OFL.txt'))) {
        if (-not (Test-Path -LiteralPath $path)) { throw "Missing $path" }
    }
    $target = (New-Object -ComObject WScript.Shell).CreateShortcut($link).TargetPath
    if ($target -ne $app) { throw "Wrong shortcut target: $target" }
    $installed = Get-ItemProperty -LiteralPath $key
    if ($installed.DisplayVersion -ne $Version) { throw 'Incorrect installed version' }
    $reported = & $app --version
    if ($LASTEXITCODE -ne 0 -or $reported -ne "liner $Version") {
        throw "Unexpected version: $reported"
    }
}

$invalid = Start-Process -FilePath $Installer -ArgumentList @('--silent', '--invalid') -PassThru -Wait
if ($invalid.ExitCode -eq 0 -or (Test-Path -LiteralPath $root)) {
    throw 'Invalid arguments must fail without installing'
}

New-Item -ItemType Directory -Path $profileDir | Out-Null
Set-Content -LiteralPath $marker -Value $token
foreach ($phase in @('clean install', 'reinstall')) {
    Write-Host "Testing $phase"
    Invoke-Setup $Installer @('--silent', '--no-launch')
    Test-Install
    if ((Get-Content -LiteralPath $marker) -ne $token) { throw "$phase changed user data" }
}

Invoke-Setup $uninstall @('/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART')
foreach ($path in @($app, $link, $key)) {
    if (Test-Path -LiteralPath $path) { throw "Not removed: $path" }
}
if ((Get-Content -LiteralPath $marker) -ne $token) { throw 'Uninstall changed user data' }
Remove-Item -LiteralPath $marker
