param([string]$ManifestUrl, [string]$LinerPath, [string]$RequestFile, [ValidateSet('menu','install','restore','configure')][string]$Action = 'menu', [switch]$NoLaunch)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Read-Package($Source, $Destination) {
    if ($Source -match '^https://') {
        Invoke-WebRequest -Uri $Source -OutFile $Destination -UseBasicParsing -TimeoutSec 300
    } elseif (Test-Path -LiteralPath $Source -PathType Leaf) {
        Copy-Item -LiteralPath $Source -Destination $Destination
    } else { throw 'Use an HTTPS manifest link or a local package file.' }
}

function Get-Hash($File) {
    $stream = [IO.File]::OpenRead($File)
    $hasher = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($hasher.ComputeHash($stream)).Replace('-', '') }
    finally { $stream.Dispose(); $hasher.Dispose() }
}

function Assert-Compatible($Directory, $Manifest) {
    $exe = Join-Path $Directory 'liner.exe'
    $bytes = [IO.File]::ReadAllBytes($exe)
    $sentinel = 'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX'
    $offset = [Text.Encoding]::ASCII.GetString($bytes).IndexOf($sentinel)
    if ($offset -lt 0) { throw 'The selected executable is not a supported Electron build.' }
    $wire = $offset + $sentinel.Length
    if ($bytes[$wire] -ne 1 -or $bytes[$wire + 1] -lt 5 -or $bytes[$wire + 2] -ne 49 -or $bytes[$wire + 6] -ne 48) {
        throw 'This build restricts application patching. Its executable has not been modified.'
    }
    $start = New-Object Diagnostics.ProcessStartInfo
    $start.FileName = $exe
    $start.Arguments = '-p "JSON.stringify({electron:process.versions.electron,arch:process.arch})"'
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    $start.EnvironmentVariables['ELECTRON_RUN_AS_NODE'] = '1'
    $start.EnvironmentVariables.Remove('NODE_OPTIONS')
    $process = [Diagnostics.Process]::Start($start)
    try {
        if (!$process.WaitForExit(15000)) { $process.Kill(); throw 'Could not inspect the installed runtime.' }
        if ($process.ExitCode -ne 0) { throw 'Could not inspect the installed runtime.' }
        $runtime = $process.StandardOutput.ReadToEnd() | ConvertFrom-Json
    } finally { $process.Dispose() }
    if (($runtime.electron -split '\.')[0] -ne [string]$Manifest.electronMajor -or $runtime.arch -ne $Manifest.arch) {
        throw 'This patch requires a matching Electron major version and architecture.'
    }
}

function Assert-Closed($Directory) {
    $running = Get-Process -Name liner -ErrorAction SilentlyContinue | Where-Object { $_.Path -and (Split-Path $_.Path) -eq $Directory }
    if ($running) { throw 'Quit Liner from its tray menu, then run this action again.' }
}

function Expand-Package($Archive, $Destination) {
    $zip = [IO.Compression.ZipFile]::OpenRead($Archive)
    try {
        foreach ($entry in $zip.Entries) {
            $parts = $entry.FullName -split '[/\\]'
            $unixType = ($entry.ExternalAttributes -shr 16) -band 61440
            if ($parts -contains '..' -or $entry.FullName -match '^[/\\]|:' -or $unixType -eq 40960) {
                throw 'The package contains an unsafe path.'
            }
            if ($parts[0] -notin @('app.asar', 'app.asar.unpacked', 'extensions', 'liner-extension-pack.json')) {
                throw 'The patch contains files outside the application resources.'
            }
        }
    } finally { $zip.Dispose() }
    [IO.Compression.ZipFile]::ExtractToDirectory($Archive, $Destination)
    if (!(Test-Path -LiteralPath (Join-Path $Destination 'app.asar')) -or
        !(Test-Path -LiteralPath (Join-Path $Destination 'liner-extension-pack.json'))) {
        throw 'The patch is missing application resources.'
    }
}

try {
    if ($RequestFile) {
        $request = Get-Content -LiteralPath $RequestFile -Raw | ConvertFrom-Json
        $ManifestUrl = $request.manifestUrl
        $LinerPath = $request.linerPath
    }
    Write-Host 'Liner extension installer' -ForegroundColor Cyan
    if (!$LinerPath) {
        $LinerPath = Join-Path $env:LOCALAPPDATA 'Programs/Liner'
        if (!(Test-Path -LiteralPath (Join-Path $LinerPath 'liner.exe'))) {
            $LinerPath = Read-Host 'Path to the installed Liner folder'
        }
    }
    $LinerPath = [IO.Path]::GetFullPath($LinerPath.Trim('"')).TrimEnd('\')
    if ($LinerPath.Length -le 3 -or ((Get-Item -LiteralPath $LinerPath).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Choose a regular application folder, outside the drive root.'
    }
    if (!(Test-Path -LiteralPath (Join-Path $LinerPath 'liner.exe')) -or
        !(Test-Path -LiteralPath (Join-Path $LinerPath 'resources/app.asar'))) {
        throw 'Choose the Liner installation folder containing liner.exe and resources/app.asar.'
    }
    $resources = Join-Path $LinerPath 'resources'
    if ((Get-Item -LiteralPath $resources).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'The resources folder must be a regular directory.' }
    $backup = Join-Path $LinerPath 'resources.liner-backup'
    if ($Action -eq 'menu') {
        Write-Host '1. Install or update a feature pack'
        Write-Host '2. Open feature configuration'
        Write-Host '3. Restore the original installation'
        switch (Read-Host 'Choose 1, 2 or 3') {
            '1' { $Action = 'install' }
            '2' { $Action = 'configure' }
            '3' { $Action = 'restore' }
            default { throw 'No action selected.' }
        }
    }
    if ($Action -eq 'configure') {
        Start-Process -FilePath (Join-Path $LinerPath 'liner.exe') -ArgumentList '--liner-extensions'
        exit 0
    }
    $lock = [IO.File]::Open($LinerPath + '.liner-install.lock', 'OpenOrCreate', 'ReadWrite', 'None')
    if ($Action -eq 'restore') {
        Assert-Closed $LinerPath
        if (!(Test-Path -LiteralPath (Join-Path $backup 'app.asar'))) { throw 'No original installation backup exists.' }
        $previous = Join-Path $LinerPath ('resources.liner-previous-' + [Guid]::NewGuid().ToString('N'))
        Move-Item -LiteralPath $resources -Destination $previous
        try { Move-Item -LiteralPath $backup -Destination $resources }
        catch { Move-Item -LiteralPath $previous -Destination $resources; throw }
        Write-Host "Restored. The removed pack is preserved at $previous" -ForegroundColor Green
        exit 0
    }
    if (!$ManifestUrl) { $ManifestUrl = Read-Host 'Paste the package manifest link' }
    $work = Join-Path ([IO.Path]::GetTempPath()) ('liner-pack-' + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $work | Out-Null
    $manifestFile = Join-Path $work 'manifest.json'
    Read-Package $ManifestUrl $manifestFile
    $manifest = Get-Content -LiteralPath $manifestFile -Raw | ConvertFrom-Json
    if ($manifest.schemaVersion -ne 2 -or $manifest.kind -ne 'resources-patch' -or $manifest.electronMajor -lt 1 -or $manifest.id -ne 'liner-feature-pack' -or
        $manifest.platform -ne 'win32' -or $manifest.arch -ne 'x64' -or
        $manifest.sha256 -notmatch '^[a-fA-F0-9]{64}$' -or $manifest.size -le 0) {
        throw 'Unsupported or invalid package manifest.'
    }
    Assert-Compatible $LinerPath $manifest
    Write-Host ("Package: " + $manifest.name + ' ' + $manifest.version)
    Write-Host 'This patches your existing Liner application resources and backs up the original resources.'
    if ((Read-Host 'Type INSTALL to continue') -cne 'INSTALL') { throw 'Installation cancelled.' }
    $source = $manifest.archive
    if ($ManifestUrl -match '^https://') {
        $source = ([Uri]::new([Uri]$ManifestUrl, $source)).AbsoluteUri
        if ($source -notmatch '^https://') { throw 'The archive must use HTTPS.' }
    } elseif ($source -notmatch '^https://') {
        $source = Join-Path (Split-Path ([IO.Path]::GetFullPath($ManifestUrl))) $source
    }
    $archive = Join-Path $work 'pack.zip'
    Write-Host 'Downloading and verifying the pack...'
    Read-Package $source $archive
    $hash = Get-Hash $archive
    if ((Get-Item -LiteralPath $archive).Length -ne $manifest.size -or
        $hash -ne $manifest.sha256) {
        throw 'Package verification failed. The installed application has not been changed.'
    }
    $patch = Join-Path $work 'patch'
    Expand-Package $archive $patch
    Write-Host 'Quit Liner completely, including its tray icon, before continuing.'
    Read-Host 'Press Enter when Liner is closed' | Out-Null
    Assert-Closed $LinerPath
    $stage = Join-Path $LinerPath ('resources.liner-stage-' + [Guid]::NewGuid().ToString('N'))
    Copy-Item -LiteralPath $resources -Destination $stage -Recurse
    $oldUnpacked = Join-Path $stage 'app.asar.unpacked'
    if (Test-Path -LiteralPath $oldUnpacked) {
        if ([IO.Path]::GetDirectoryName([IO.Path]::GetFullPath($oldUnpacked)) -ne $stage) { throw 'Invalid staging path.' }
        Remove-Item -LiteralPath $oldUnpacked -Recurse -Force
    }
    Get-ChildItem -LiteralPath $patch | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $stage -Recurse -Force }
    $previous = $backup
    if (Test-Path -LiteralPath $backup) { $previous = Join-Path $LinerPath ('resources.liner-previous-' + [Guid]::NewGuid().ToString('N')) }
    Move-Item -LiteralPath $resources -Destination $previous
    try { Move-Item -LiteralPath $stage -Destination $resources }
    catch { Move-Item -LiteralPath $previous -Destination $resources; throw }
    Write-Host "Patched existing Liner. Original resources are preserved at $backup" -ForegroundColor Green
    if (!$NoLaunch) { Start-Process -FilePath (Join-Path $LinerPath 'liner.exe') -ArgumentList '--liner-extensions' }
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
} finally { if ($lock) { $lock.Dispose() } }
