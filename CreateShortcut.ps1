$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$Desktop = [Environment]::GetFolderPath('Desktop')
$ShortcutPath = Join-Path $Desktop 'Accessories Planet.lnk'
$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = Join-Path $ProjectRoot 'Start Accessories Planet.bat'
$Shortcut.WorkingDirectory = $ProjectRoot
$Shortcut.IconLocation = Join-Path $ProjectRoot 'icon.ico'
$Shortcut.Description = 'Start Accessories Planet inventory and sales software'
$Shortcut.Save()
Write-Host "Shortcut created at $ShortcutPath"
