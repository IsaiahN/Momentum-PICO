# Run this after enabling Intel VT-x in BIOS, enabling Microsoft-Hyper-V, and rebooting.
# It starts the official PICO Emulator, installs the signed APK, and launches Momentum.
# Then start your screen recorder, press AUTO DEMO in the hub, and record under 3 minutes.
$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $PSScriptRoot
$apk = Join-Path $repo 'releases\Momentum-PICO.apk'
$adb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
$cli = Join-Path $env:APPDATA 'npm\node_modules\@picoxr\pico-cli\dist\index.js'
$env:PICO_HOME = Join-Path $env:LOCALAPPDATA 'PICO\sdk'

if (-not (Test-Path $apk)) {
  throw "APK missing at $apk. Run 'node android/build-apk.mjs' in the repo root first."
}

Write-Output 'Starting PICO Emulator 6.3.1...'
node $cli emulator start --yes

Write-Output 'Waiting for adb...'
& $adb wait-for-device
Start-Sleep -Seconds 5

Write-Output 'Installing Momentum...'
& $adb install -r $apk

Write-Output 'Launching Momentum...'
& $adb shell am start -n com.orbanox.momentum/.MainActivity

Write-Output 'Ready. Start recording, press AUTO DEMO in the hub, then upload the video to YouTube (under 3 minutes) and paste its URL into Devpost.'
