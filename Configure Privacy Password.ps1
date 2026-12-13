$password = Read-Host 'Choose the Accessories Planet owner password' -AsSecureString
$confirmation = Read-Host 'Confirm the owner password' -AsSecureString

if ($password.Length -eq 0) {
  Write-Error 'The owner password cannot be empty.'
  exit 1
}

$passwordBuffer = [IntPtr]::Zero
$confirmationBuffer = [IntPtr]::Zero

try {
  $passwordBuffer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($password)
  $confirmationBuffer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($confirmation)
  $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordBuffer)
  $plainConfirmation = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($confirmationBuffer)

  if ($plainPassword -cne $plainConfirmation) {
    Write-Error 'The passwords do not match.'
    exit 1
  }

  [Environment]::SetEnvironmentVariable('ACCESSORIES_PRIVACY_PASSWORD', $plainPassword, [EnvironmentVariableTarget]::User)
  $env:ACCESSORIES_PRIVACY_PASSWORD = $plainPassword
  Write-Host 'Owner password saved for your Windows user. Restart the app backend before unlocking.'
  Write-Host 'The backend reads this saved setting directly, including when started from Explorer or a desktop shortcut.'
} finally {
  if ($passwordBuffer -ne [IntPtr]::Zero) {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordBuffer)
  }
  if ($confirmationBuffer -ne [IntPtr]::Zero) {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($confirmationBuffer)
  }
  $password.Dispose()
  $confirmation.Dispose()
  $plainPassword = $null
  $plainConfirmation = $null
}
