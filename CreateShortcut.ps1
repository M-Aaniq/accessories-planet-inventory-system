$WshShell = New-Object -comObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut("C:\Users\HP\Desktop\Accessories Planet.lnk")
$Shortcut.TargetPath = "C:\Users\HP\Desktop\accesory planet software\Start Accessories Planet.bat"
$Shortcut.WorkingDirectory = "C:\Users\HP\Desktop\accesory planet software"
$Shortcut.Save()
