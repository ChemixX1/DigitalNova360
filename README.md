# Digital Nova360

Tienda de demostración en React con TypeScript, Vite, Express y SQLite

## Entorno local

Usa Node 24 o superior y ejecuta en la raíz del proyecto

```sh
npm ci
npx playwright install chromium --only-shell
npm run check
npm start
```

Abre [la tienda](http://127.0.0.1:5360/) o usa `npm run dev` para trabajar en [la versión de desarrollo](http://127.0.0.1:5361/)

## Anuncios y pedidos

Abre [el panel](http://127.0.0.1:5360/panel) con la clave generada en `.data/panel.txt` al iniciar por primera vez o define la variable de entorno `NOVA_ADMIN_KEY` antes de iniciar el servidor

- Crea avisos de bienvenida, diapositivas de portada o paneles entre los productos
- Configura prioridad, vigencia, texto, enlace y frecuencia de apertura
- El modal se muestra al entrar en la portada una vez por sesión de pestaña de forma predeterminada
- Para probar otro anuncio ajusta su prioridad, guarda los cambios y abre la portada en una pestaña nueva
- Gestiona pedidos manuales y solicitudes de soporte desde el panel

## Catálogo y diseño

- Los 23 productos y sus planes de referencia están en `server/catalog.json`
- Los anuncios iniciales de `server/ads.json` se importan al crear la base local y se modifican desde el panel
- Los textos de la interfaz prescinden de puntos finales y separadores de punto
- La portada agrupa plataformas, cursos, herramientas y recursos según `src/catalog.ts`
- Los 15 iconos de categorías y servicios están en `public/iconos` y se asignan en `src/icons.tsx`
- Ejecuta `node scripts/exportar-iconos.mjs` después de instalar Chromium para exportar los iconos en SVG y PNG transparente a `exportacion`

## Límites de la demostración

Usa datos ficticios para las cuentas y mensajes de prueba

Las recargas, compras y entregas son simuladas y no generan cobros ni credenciales de plataformas externas

Los importes, las ventas y el inventario son de referencia y el cambio de prueba es de S/ 3,50 por dólar

Las cuentas, los mensajes y los pedidos se guardan en `.data/nova.sqlite` sin conexión a la tienda original

No compartas la carpeta `.data` ni la clave del panel

## Validación

`npm run check` ejecuta ESLint, pruebas de API, TypeScript, compilación, análisis de indicadores con [ECC](https://github.com/affaan-m/ECC), pruebas de navegador con Playwright y axe y la auditoría de dependencias de npm

Se usan [Radix UI](https://github.com/radix-ui/primitives) para los menús y preguntas frecuentes, [Lucide](https://github.com/lucide-icons/lucide) para las acciones y [Front End Checklist](https://github.com/thedaviddias/Front-End-Checklist) como guía de revisión

Los nombres y marcas de los productos pertenecen a sus titulares
