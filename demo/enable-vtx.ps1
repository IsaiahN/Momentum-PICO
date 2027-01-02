<#
  Turn on Intel VT-x in the BIOS on this HP EliteDesk 800 G3 from PowerShell,
  then enable Microsoft-Hyper-V so the PICO emulator can boot.

  Windows cannot flip VT-x by itself when firmware reports it as off. This
  script installs HP's official Client Management Script Library (HPCMSL) and
  uses Set-HPBIOSSettingValue to write the BIOS setting, then enables the
  Windows hypervisor. It asks for administrator approval and needs one restart
  before VT-x is active.

  Run: powershell -ExecutionPolicy Bypass -File demo\enable-vtx.ps1
  Add -Reboot to restart automatically once the settings are written.
#>
param([switch]$Reboot)

$ErrorActionPreference = 'Stop'
$work = Join-Path $env:TEMP 'momentum-hp-vtx'
New-Item -ItemType Directory -Force -Path $work | Out-Null
Start-Transcript -Path (Join-Path $work 'run.log') -Append | Out-Null

function Test-Admin {
  $id = [Security.Principal.WindowsIdentity]::GetCurrent()
  $p = New-Object Security.Principal.WindowsPrincipal($id)
  return $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

if (-not (Test-Admin)) {
  Write-Host 'Requesting administrator approval...'
  $args = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"")
  if ($Reboot) { $args += '-Reboot' }
  Start-Process -FilePath 'powershell.exe' -ArgumentList $args -Verb RunAs
  Stop-Transcript | Out-Null
  exit 0
}

$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
Write-Host "CPU: $($cpu.Name)"
Write-Host "VT-x before: $($cpu.VirtualizationFirmwareEnabled)"

# Install HP's official PowerShell module if it is not already present.
if (-not (Get-Module -ListAvailable HP.ClientManagement)) {
  $installer = Join-Path $work 'hp-cmsl-1.9.1.exe'
  if (-not (Test-Path $installer)) {
    Write-Host 'Downloading HP Client Management Script Library...'
    Invoke-WebRequest -Uri 'https://hpia.hpcloud.hp.com/downloads/cmsl/hp-cmsl-1.9.1.exe' -OutFile $installer -UseBasicParsing
  }
  Write-Host 'Installing HP Client Management Script Library...'
  $p = Start-Process -FilePath $installer -ArgumentList '/VERYSILENT','/NORESTART','/SUPPRESSMSGBOXES' -Wait -PassThru
  if ($p.ExitCode -ne 0) { throw "HPCMSL installer exited with code $($p.ExitCode)." }
}

Import-Module HP.ClientManagement -Force
$settings = Get-HPBIOSSettingsList | Where-Object { $_.Name -match 'Virtualization' }
$settings | Select-Object Name, Value | Format-Table -AutoSize | Out-String | Write-Host

$target = $settings | Where-Object { $_.Name -match 'Virtualization Technology \(VTx\)' } | Select-Object -First 1
if (-not $target) { throw 'No Virtualization Technology (VTx) setting found on this BIOS.' }
Write-Host "Setting $($target.Name) to Enable..."
Set-HPBIOSSettingValue -Name $target.Name -Value 'Enable'
$after = Get-HPBIOSSettingValue -Name $target.Name
Write-Host "BIOS setting now: $after"

Write-Host 'Enabling Microsoft-Hyper-V...'
Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V -All -NoRestart | Out-Null
bcdedit /set hypervisorlaunchtype auto | Out-Null

Write-Host ''
Write-Host 'Done. VT-x and Hyper-V are staged. A restart is required before the PICO emulator will boot.'
Write-Host 'After the restart, check:'
Write-Host '  (Get-CimInstance Win32_Processor).VirtualizationFirmwareEnabled'
Write-Host '  (Get-ComputerInfo HyperVisorPresent).HyperVisorPresent'

Stop-Transcript | Out-Null
if ($Reboot) { Restart-Computer -Force }
