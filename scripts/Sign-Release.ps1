param([Parameter(Mandatory)][string]$Directory)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$version = (Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected a stable version' }
$dir = (Resolve-Path -LiteralPath $Directory).Path
$key = Join-Path $env:LOCALAPPDATA 'BipovoSigning/bipovo.key'
$pub = (Get-Content "$key.pub" -Raw).Trim()
$config = Get-Content (Join-Path $root 'src-tauri/tauri.conf.json') -Raw | ConvertFrom-Json
if ($config.plugins.updater.pubkey -cne $pub -or $config.version -ne $version) { throw 'Wrong version or key' }
$secret = ConvertTo-SecureString (Get-Content "$key.dpapi" -Raw).Trim()
$packages = [ordered]@{
  'windows-x86_64'="Bipovo_${version}_x64-setup.exe"
  'darwin-aarch64'='Bipovo-aarch64-apple-darwin.app.tar.gz'
  'darwin-x86_64'='Bipovo-x86_64-apple-darwin.app.tar.gz'
}
$manifest = [ordered]@{version=$version;platforms=@{}}
foreach ($platform in $packages.Keys) {
  $name = $packages[$platform]
  $file = Join-Path $dir $name
  if (!(Test-Path -LiteralPath $file -PathType Leaf)) {continue}
  try {
    $env:TAURI_SIGNING_PRIVATE_KEY = [pscredential]::new('local',$secret).GetNetworkCredential().Password
    $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ''
    & (Join-Path $root 'node_modules/.bin/tauri.cmd') signer sign --app-version $version $file | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Signing failed' }
  } finally {
    Remove-Item Env:TAURI_SIGNING_PRIVATE_KEY,Env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD -ErrorAction SilentlyContinue
  }
  $signature = (Get-Content "$file.sig" -Raw).Trim()
  if (![Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($signature)).Contains($version)) {throw 'Version not bound'}
  $manifest.platforms[$platform]=@{signature=$signature;url="https://github.com/latkn/bipovo/releases/download/v$version/$name"}
}
if (!$manifest.platforms.Count) {throw 'No packages found'}
[IO.File]::WriteAllText((Join-Path $dir 'latest.json'),($manifest | ConvertTo-Json -Depth 6),[Text.UTF8Encoding]::new($false))
