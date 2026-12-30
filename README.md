# Digital Nova360

Tienda de accesos digitales con billetera, pagos reconocidos desde el teléfono, gestor de cuentas y portal de revendedores

React con TypeScript, Vite, Express y SQLite

## Empezar

Usa Node 24 o superior

```sh
npm ci
npx playwright install chromium --only-shell
npm run demo
```

Abre [la demostración](http://127.0.0.1:5362/). Tiene datos ficticios en memoria y se reinicia con el servidor

| Entrada                              | Usuario              | Clave          |
| ------------------------------------ | -------------------- | -------------- |
| Cliente                              | `cliente@demo.pe`    | `demo-nova360` |
| Revendedor                           | `revendedor@demo.pe` | `demo-nova360` |
| [Panel](http://127.0.0.1:5362/panel) |                      | `demo-nova360` |

## Comandos

| Comando                       | Uso                                                      |
| ----------------------------- | -------------------------------------------------------- |
| `npm run dev`                 | Desarrollo en el puerto 5361                             |
| `npm run build` y `npm start` | Tienda real en el puerto 5360                            |
| `npm run demo`                | Demostración en el puerto 5362, solo en esta computadora |
| `npm run apk`                 | Genera `movil/nova-pagos.apk`                            |
| `npm run iconos`              | Exporta los íconos en SVG y PNG a `exportacion`          |
| `npm run check`               | Todas las comprobaciones                                 |

## Qué hace

- **Cuentas madre**: cada cuenta tiene proveedor, costo, vencimiento y perfiles. Al cambiar su clave o un PIN se actualizan las compras de todos sus clientes
- **Vencimientos**: el cliente elige renovación manual, automática o no renovar, también para una sola plataforma de un combo. Lo que no se renueva vuelve al stock y la cuenta queda marcada para cambiar la clave
- **Pagos**: el teléfono envía los avisos de Yape, Binance y PayPal. Se acredita solo cuando el monto y el código coinciden con una recarga, lo dudoso queda en Pagos para revisión
- **Combos y cupones**: se crean desde el panel con su precio, vigencia y límite de usos
- **Revendedores**: precio menor general o por persona y un gestor propio con clientes, vencimientos y ganancias
- **Negocio**: ventas, gastos en proveedores, resultado del mes y exportación a CSV

## Primer inicio

1. Ejecuta `npm run build` y `npm start`
2. Entra a [el panel](http://127.0.0.1:5360/panel) con la clave de `.data/panel.txt`
3. En Ajustes completa los datos de Yape, Binance y PayPal
4. En Cuentas madre registra tus cuentas y perfiles
5. En Pagos conecta el teléfono, según [la guía de la app](movil/README.md)

## Publicar

Necesita un servidor que ejecute Node y conserve el disco. Un hosting compartido solo de PHP no sirve

| Variable          | Uso                                                       |
| ----------------- | --------------------------------------------------------- |
| `PORT`, `HOST`    | Puerto y dirección donde escucha                          |
| `NOVA_HTTPS=1`    | Cookies seguras y HSTS, obligatorio al publicar con https |
| `NOVA_PROXY`      | Cantidad de proxies delante del servidor, por ejemplo `1` |
| `NOVA_ADMIN_KEY`  | Clave del panel, reemplaza `.data/panel.txt`              |
| `NOVA_SECRET_KEY` | Clave de cifrado, reemplaza `.data/cifrado.txt`           |

Respalda `.data` completa y en privado. Contiene la base, la clave que descifra las cuentas y la firma de la app: si se pierde `cifrado.txt` las contraseñas guardadas no se recuperan

## Estructura

| Ruta                                        | Contenido                                                |
| ------------------------------------------- | -------------------------------------------------------- |
| `server/core.mjs`                           | Reglas del negocio: compras, stock, pagos, vencimientos  |
| `server/api.mjs`                            | Rutas, sesiones y permisos                               |
| `server/db.mjs`                             | Tablas                                                   |
| `server/catalog.json`, `server/ads.json`    | Datos iniciales, luego se editan en el panel             |
| `src/tienda`, `src/cuenta`, `src/comunidad` | Tienda y área del cliente                                |
| `src/trabajo`                               | Revendedores y su gestor                                 |
| `src/panel`                                 | Panel de administración                                  |
| `src/ui`, `src/estilos`                     | Piezas comunes y estilos                                 |
| `public/productos`                          | Imagen y video de cada producto, con su `id` como nombre |
| `public/secciones`                          | Imagen de las cuatro secciones del inicio                |
| `scripts/escenas`                           | Código que genera las imágenes de `public/secciones`     |
| `movil`                                     | App Android, instalador y guía                           |

Los importes se guardan en céntimos de sol. Los textos de la interfaz no llevan punto final ni separadores de punto

Cada producto usa dos imágenes: `<id>.webp` de 1240 × 800 y `<id>-m.webp` de 620 × 400. El color de su marca y si tiene video se indican en `src/ui/marca.tsx`. Mientras un producto no figure ahí, la tarjeta muestra su nombre

## Diseño

- **Íconos**: se importan por su nombre de [Solar](https://icon-sets.iconify.design/solar/), por ejemplo `import Bolsa from "icono:bag-4-linear"`, y se agrupan en `src/ui/iconos.tsx`
- **Anuncios**: los carteles son código, en `src/ui/carteles.tsx` y `src/estilos/carteles.css`. Desde el panel se elige el cartel, el texto, el enlace y la palabra gigante del fondo
- **Secciones**: `scripts/escenas` modela los objetos en Blender y revela la foto con Python, numpy y Pillow. El orden está escrito al inicio de `escenas.py`

## Comprobaciones

`npm run check` ejecuta ESLint, pruebas del servidor, TypeScript, compilación, análisis con [ECC](https://github.com/affaan-m/ECC), pruebas de navegador con Playwright y axe en anchos de 320 a 1440, y la auditoría de npm

## Créditos

Íconos [Solar](https://www.figma.com/community/file/1166831539721848736) de 480 Design con licencia CC BY 4.0, servidos por [Iconify](https://iconify.design). Logotipos de [theSVG](https://github.com/glincker/thesvg), [Custom Brand Icons](https://github.com/elax46/custom-brand-icons) y [Simple Icons](https://simpleicons.org). Tipografías DM Sans y Manrope con licencia SIL OFL

Los nombres y marcas de los productos pertenecen a sus titulares
