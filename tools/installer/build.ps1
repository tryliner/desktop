[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Iscc,
    [Parameter(Mandatory)][string]$App,
    [Parameter(Mandatory)][string]$Output
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$repo = Resolve-Path "$PSScriptRoot/../.."
$target = 'x86_64-pc-windows-msvc'
$manifest = Join-Path $PSScriptRoot 'Cargo.toml'
$metadata = cargo +stable metadata --locked --no-deps --format-version 1 --manifest-path "$repo/Cargo.toml" | ConvertFrom-Json
$version = ($metadata.packages | Where-Object name -eq 'liner').version
if (-not $version) { throw 'Missing Liner version' }

$work = New-Item -ItemType Directory -Force -Path "$repo/target/installer"
$source = New-Item -ItemType Directory -Force -Path "$work/source"
Copy-Item -LiteralPath $App -Destination "$source/liner.exe"
Copy-Item -LiteralPath "$repo/LICENSE" -Destination $source.FullName
Copy-Item -LiteralPath "$repo/assets/fonts/montserrat/OFL.txt" -Destination "$source/Montserrat-OFL.txt"
Copy-Item -LiteralPath "$PSScriptRoot/assets/OFL-Inter.txt" -Destination "$source/Inter-OFL.txt"

& $Iscc "/DAppSource=$source" "/DAppVersion=$version" "/O$work" /Fpayload "$PSScriptRoot/setup.iss"
$env:LINER_SETUP_PAYLOAD = (Resolve-Path "$work/payload.exe").Path
$cargoArgs = @('--locked', '--manifest-path', $manifest, '--target-dir', $work.FullName, '--target', $target)
cargo +stable fmt --manifest-path $manifest --check
cargo +stable clippy @cargoArgs --all-targets -- -D warnings
cargo +stable test @cargoArgs
cargo +stable build @cargoArgs --release
Copy-Item -LiteralPath "$work/$target/release/liner-setup.exe" -Destination $Output
if ($env:GITHUB_OUTPUT) { "version=$version" >> $env:GITHUB_OUTPUT }
