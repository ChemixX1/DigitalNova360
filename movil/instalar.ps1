<#
Instala y configura Nova Pagos en el teléfono que recibe los pagos

  .\movil\instalar.ps1 -Url https://digitalnova360.pro -Clave CLAVE_DEL_PANEL
  .\movil\instalar.ps1 -Demo -Clave CLAVE_DEL_PANEL    prueba por cable con npm run demo
  .\movil\instalar.ps1 -Revisar                        solo muestra el estado
#>
param(
  [string]$Url = "https://digitalnova360.pro",
  [string]$Clave = "",
  [string]$Telefono = "",
  [string]$Adb = "",
  [int]$Puerto = 5362,
  [switch]$Demo,
  [switch]$Revisar
)
$ErrorActionPreference = "Stop"
$paquete = "pro.digitalnova360.pagos"
$servicio = "$paquete/$paquete.Escucha"
$apk = Join-Path $PSScriptRoot "nova-pagos.apk"
$apps = [ordered]@{
  "Yape"            = "com.bcp.innovacxion.yapeapp"
  "Binance"         = "com.binance.dev"
  "PayPal"          = "com.paypal.android.p2pmobile"
  "PayPal Business" = "com.paypal.merchant.client"
}

function Write-Paso($texto) { Write-Host "`n$texto" -ForegroundColor Cyan }
function Write-Bien($texto) { Write-Host "  Listo  $texto" -ForegroundColor Green }
function Write-Falta($texto) { Write-Host "  Falta  $texto" -ForegroundColor Yellow }

# ---------- adb ----------
if (-not $Adb) {
  $opciones = @()
  $enRuta = Get-Command adb -ErrorAction SilentlyContinue
  if ($enRuta) { $opciones += $enRuta.Source }
  $opciones += "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
  $opciones += "$env:LOCALAPPDATA\Microsoft\WinGet\Links\adb.exe"
  $Adb = $opciones | Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $Adb) {
  Write-Falta "adb no está instalado"
  Write-Host "  Instálalo con   winget install Google.PlatformTools"
  Write-Host "  Abre otra terminal y vuelve a ejecutar este script"
  exit 1
}

$script:serie = @()
function Invoke-Adb {
  param([string[]]$Lista, [switch]$Opcional)
  # adb escribe avisos por stderr aunque termine bien, solo cuenta el código de salida
  $antes = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try { $salida = (& $Adb @($script:serie + $Lista) 2>&1 | ForEach-Object { "$_" }) -join "`n" }
  finally { $ErrorActionPreference = $antes }
  if ($LASTEXITCODE -ne 0 -and -not $Opcional) { throw "adb $($Lista[0]) falló: $salida" }
  return $salida.Trim()
}

# ---------- Teléfono ----------
Write-Paso "Buscando el teléfono"
$lineas = (Invoke-Adb @("devices")) -split "`n" | Where-Object { $_ -match "^\S+\s+(device|unauthorized|offline)\s*$" }
if ($lineas -match "unauthorized") {
  Write-Falta "acepta el mensaje Permitir depuración USB en la pantalla del teléfono y vuelve a ejecutar"
  exit 1
}
$listos = @($lineas | Where-Object { $_ -match "\sdevice\s*$" } | ForEach-Object { ($_ -split "\s+")[0] })
if ($Telefono) { $listos = @($listos | Where-Object { $_ -eq $Telefono }) }
if ($listos.Count -eq 0) {
  Write-Falta "no hay ningún teléfono conectado"
  Write-Host "  1  Ajustes, Acerca del teléfono, toca 7 veces Número de compilación"
  Write-Host "  2  Ajustes, Opciones de desarrollador, activa Depuración USB"
  Write-Host "  3  Conecta el cable y acepta el mensaje en la pantalla"
  exit 1
}
if ($listos.Count -gt 1) {
  Write-Falta "hay varios teléfonos, elige uno con -Telefono"
  $listos | ForEach-Object { Write-Host "  $_" }
  exit 1
}
$script:serie = @("-s", $listos[0])
$modelo = Invoke-Adb @("shell", "getprop ro.product.model")
$sdk = [int](Invoke-Adb @("shell", "getprop ro.build.version.sdk"))
Write-Bien "$modelo, Android $(Invoke-Adb @("shell", "getprop ro.build.version.release"))"
if ($sdk -lt 26) { throw "Se necesita Android 8 o superior" }

function Show-Estado {
  Write-Paso "Estado"
  if (Invoke-Adb @("shell", "pm path $paquete") -Opcional) { Write-Bien "app instalada" } else { Write-Falta "app sin instalar"; return }
  $lectores = Invoke-Adb @("shell", "settings get secure enabled_notification_listeners")
  if ($lectores -like "*$paquete/*") { Write-Bien "acceso a las notificaciones" }
  else { Write-Falta "acceso a las notificaciones, actívalo desde la app Nova Pagos" }
  if ((Invoke-Adb @("shell", "dumpsys deviceidle whitelist") -Opcional) -like "*$paquete*") { Write-Bien "batería sin restricciones" }
  else { Write-Falta "batería sin restricciones" }
  if ($sdk -ge 35) {
    $permiso = Invoke-Adb @("shell", "cmd appops get $paquete RECEIVE_SENSITIVE_NOTIFICATIONS") -Opcional
    if ($permiso -match "allow") { Write-Bien "lectura de avisos con código de seguridad" }
    else { Write-Falta "lectura de avisos con código, desactiva Notificaciones mejoradas en Ajustes, Notificaciones" }
  }
  foreach ($a in $apps.GetEnumerator()) {
    if (Invoke-Adb @("shell", "pm path $($a.Value)") -Opcional) { Write-Bien "$($a.Key) instalado" }
    else { Write-Host "  No está  $($a.Key)" -ForegroundColor DarkGray }
  }
}
if ($Revisar) { Show-Estado; exit 0 }

# ---------- Datos de conexión ----------
if ($Demo) { $Url = "http://127.0.0.1:$Puerto" }
elseif ($Url -match "^http://127\.0\.0\.1:(\d{2,5})/?$") { $Demo = $true; $Puerto = [int]$Matches[1] }
$Url = $Url.Trim().TrimEnd("/")
if ($Url -notmatch "^(https://([a-z0-9-]+\.)*(digitalnova360|digitalstreaming)\.pro|http://127\.0\.0\.1:\d{2,5})$") {
  throw "La dirección debe ser https y pertenecer a digitalnova360.pro o digitalstreaming.pro"
}
if (-not $Clave) { $Clave = Read-Host "Pega la clave de conexión, panel, Pagos, Generar clave" }
$Clave = $Clave.Trim()
if ($Clave -notmatch "^[a-f0-9]{48}$") { throw "La clave no tiene el formato que genera el panel" }
if (-not (Test-Path $apk)) { throw "Falta $apk, genera el archivo con npm run apk" }

# ---------- Instalación ----------
Write-Paso "Instalando Nova Pagos"
Invoke-Adb @("install", "-r", $apk) | Out-Null
Write-Bien "app instalada"

Write-Paso "Dando permisos"
if ($sdk -ge 33) { Invoke-Adb @("shell", "cmd appops set $paquete ACCESS_RESTRICTED_SETTINGS allow") -Opcional | Out-Null }
if ($sdk -ge 27) { Invoke-Adb @("shell", "cmd notification allow_listener $servicio") -Opcional | Out-Null }
Invoke-Adb @("shell", "dumpsys deviceidle whitelist +$paquete") -Opcional | Out-Null
# Desde Android 15 los avisos que parecen llevar un código llegan ocultos a otras apps
if ($sdk -ge 35) { Invoke-Adb @("shell", "cmd appops set --user 0 $paquete RECEIVE_SENSITIVE_NOTIFICATIONS allow") -Opcional | Out-Null }
if ($Demo) { Invoke-Adb @("reverse", "tcp:$Puerto", "tcp:$Puerto") | Out-Null }

Write-Paso "Abriendo la app con los datos de conexión"
Invoke-Adb @("shell", "am start -n $paquete/.Principal --es url '$Url' --es clave '$Clave'") | Out-Null
Write-Bien "toca Guardar y probar en el teléfono"
Show-Estado
Write-Host "`nPara comprobarlo, haz una recarga pequeña y mírala en el panel, sección Pagos"
