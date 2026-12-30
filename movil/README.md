# Nova Pagos

App Android que lee los avisos de Yape, Binance y PayPal y los envía a la tienda para acreditar recargas

Solo mira esas apps, solo envía a `digitalnova360.pro` o `digitalstreaming.pro` por https y borra cada aviso del teléfono cuando la tienda lo recibe

Se instala en el teléfono donde llegan los pagos. Ese teléfono debe quedarse encendido, con internet y con las notificaciones de esas apps activas

## Instalar por cable

Es la forma recomendada porque deja todos los permisos listos

1. En el teléfono toca siete veces Número de compilación, en Ajustes, Acerca del teléfono
2. Activa Depuración USB en Opciones de desarrollador y conecta el cable
3. En la computadora instala adb con `winget install Google.PlatformTools` y abre otra terminal
4. En el panel de la tienda entra a Pagos y toca Generar clave
5. Ejecuta el comando que muestra el panel, que tiene esta forma

```powershell
powershell -ExecutionPolicy Bypass -File movil\instalar.ps1 -Url https://digitalnova360.pro -Clave LA_CLAVE
```

6. Toca Guardar y probar en el teléfono

Para ver el estado más adelante usa `powershell -ExecutionPolicy Bypass -File movil\instalar.ps1 -Revisar`

Al terminar puedes desactivar Depuración USB

## Instalar sin cable

1. Abre el panel desde el teléfono, entra a Pagos y toca Descargar APK
2. Abre el archivo y permite instalar desde el navegador. Play Protect puede avisar que no conoce la app porque no viene de Play Store
3. En el panel toca Generar clave y luego Abrir en Nova Pagos
4. Toca Guardar y probar y sigue los pasos pendientes que muestra la app
5. Si Android bloquea el acceso a notificaciones, entra a Ajustes, Aplicaciones, Nova Pagos, abre el menú de tres puntos y toca Permitir ajustes restringidos

## Android 15 o superior

Desde esa versión Android puede ocultar a otras apps los avisos que parecen llevar un código, y el de Yape lleva uno de tres dígitos

El instalador por cable da el permiso que hace falta. Sin cable, desactiva Notificaciones mejoradas en Ajustes, Notificaciones

Si el contenido llega oculto, el panel lo indica en Pagos

## Comprobar los formatos

Los textos de Yape, Binance y PayPal pueden cambiar con cada versión e idioma. Antes de abrir al público haz un pago pequeño con cada app y revisa en Pagos que se haya leído

También puedes pegar el texto de un aviso real en Probar un aviso, que no acredita saldo. Las reglas de lectura están en `server/util.mjs`, así que se corrigen sin reinstalar la app

## Generar el APK

```sh
npm run apk
```

La primera vez descarga las herramientas de Android a `movil/.herramientas` y comprueba su huella SHA-256

La firma se crea en `.data/firma`. Guarda una copia privada de esa carpeta: sin ella no podrás publicar una actualización que se instale sobre la app actual

Al cambiar la app sube `VERSION` en `movil/compilar.mjs`
