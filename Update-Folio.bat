@echo off
setlocal DisableDelayedExpansion
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference = 'Stop';" ^
"$ProgressPreference = 'SilentlyContinue';" ^
"[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12;" ^
"$root = Join-Path $env:LOCALAPPDATA 'FolioDev';" ^
"$live = Join-Path $root 'Extension';" ^
"$backup = Join-Path $root 'Previous';" ^
"$stage = Join-Path $root ([guid]::NewGuid().ToString());" ^
"$next = Join-Path $stage 'Extension';" ^
"$zip = Join-Path $stage 'source.zip';" ^
"$utf8 = New-Object System.Text.UTF8Encoding($false);" ^
"$null = New-Item -ItemType Directory -Path $next -Force;" ^
"$lock = [IO.File]::Open((Join-Path $root 'update.lock'),'OpenOrCreate','ReadWrite','None');" ^
"try {" ^
"    if ( -not (Test-Path $live) -and (Test-Path $backup)) { [IO.Directory]::Move($backup,$live) };" ^
"    $installed = Test-Path $live;" ^
"    if ($installed -and  -not (Test-Path (Join-Path $live 'reload.js'))) { throw 'Unknown installation. Check FolioDev folder.' };" ^
"    Write-Host 'Checking github.com/vodghstls/Folio (dev)...';" ^
"    $repo = 'https://api.github.com/repos/vodghstls/Folio';" ^
"    $sha = (Invoke-RestMethod -Uri ($repo+'/commits/dev') -TimeoutSec 25 -Headers @{'Cache-Control'='no-cache'}).sha;" ^
"    if ($sha -notmatch '\A[a-f0-9]{40}$') { throw 'Invalid GitHub revision' };" ^
"    $version = 'dev-'+$sha;" ^
"    if ($installed -and ((Get-Content (Join-Path $live 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version_name -eq $version)) {" ^
"        Write-Host ('Already current: '+$sha.Substring(0,7));" ^
"        return;" ^
"    };" ^
"    Invoke-WebRequest -UseBasicParsing -Uri ('https://codeload.github.com/vodghstls/Folio/zip/'+$sha) -OutFile $zip -TimeoutSec 60;" ^
"    Add-Type -AssemblyName System.IO.Compression.FileSystem;" ^
"    $archive = [IO.Compression.ZipFile]::OpenRead($zip);" ^
"    try {" ^
"        foreach ($file in 'manifest.json','reader.js','worker.js','popup.html','popup.js','style.css','list.png','cache.js','i18n.js','devtools/reload.js','devtools/watch.js') {" ^
"            $entry = $archive.GetEntry('Folio-'+$sha+'/'+$file);" ^
"            if ( -not $entry -or $entry.Length -le 0 -or $entry.Length -gt 5242880) { throw ('Missing or invalid file: '+$file) };" ^
"            [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,(Join-Path $next ([IO.Path]::GetFileName($file))));" ^
"        };" ^
"    } finally { $archive.Dispose() };" ^
"    $mp = Join-Path $next 'manifest.json';" ^
"    $m = Get-Content $mp -Encoding UTF8 -Raw | ConvertFrom-Json;" ^
"    if ($m.name -ne 'Folio' -or $m.manifest_version -ne 3 -or $m.background.service_worker -ne 'worker.js' -or ($m.permissions -join ',') -ne 'activeTab,scripting,storage' -or ($m.content_scripts[0].matches -join ',') -ne 'https://chatgpt.com/*') { throw 'Unexpected extension manifest' };" ^
"    $m.name = 'Folio Dev';" ^
"    $m.action.default_title = 'Folio Dev '+$sha.Substring(0,7);" ^
"    $m | Add-Member -NotePropertyName version_name -NotePropertyValue $version -Force;" ^
"    $m | Add-Member -NotePropertyName host_permissions -NotePropertyValue @('https://chatgpt.com/*') -Force;" ^
"    $m.permissions += 'alarms';" ^
"    $m.content_scripts[0].js += 'watch.js';" ^
"    [IO.File]::AppendAllText((Join-Path $next 'worker.js'),([Environment]::NewLine+'importScripts(''reload.js'')'),$utf8);" ^
"    [IO.File]::WriteAllText($mp,($m | ConvertTo-Json -Depth 20),$utf8);" ^
"    if (Test-Path $backup) {" ^
"        if ( -not (Test-Path (Join-Path $backup 'reload.js'))) { throw 'Unknown backup folder' };" ^
"        Remove-Item -LiteralPath $backup -Recurse -Force;" ^
"    };" ^
"    if ($installed) { [IO.Directory]::Move($live,$backup) };" ^
"    try { [IO.Directory]::Move($next,$live) } catch {" ^
"        if ($installed) { [IO.Directory]::Move($backup,$live) };" ^
"        throw;" ^
"    };" ^
"    Write-Host ('Folio Dev '+$sha.Substring(0,7)+' installed in '+$live);" ^
"    if ( -not $installed) {" ^
"        Write-Host 'Chrome: chrome://extensions/ > Developer mode > Load unpacked > select Extension';" ^
"        if ($env:OS -eq 'Windows_NT') { Start-Process explorer.exe -ArgumentList ([string][char]34+$root+[char]34) };" ^
"    } else { Write-Host 'Return to ChatGPT. Folio Dev will check for updates automatically.' };" ^
"} finally {" ^
"    $lock.Dispose();" ^
"    Remove-Item -LiteralPath $stage -Recurse -Force;" ^
"};"
if errorlevel 1 (
 echo Update failed. Keep your existing installation and try again.
 pause
 exit /b 1
)
timeout /t 6 >nul
