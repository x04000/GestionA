# GestionA

[English](README.en.md)

Aplicación web instalable (PWA) para llevar suscripciones y tickets. No tiene servidor: los datos se cifran con un PIN y se guardan en el navegador.

Desarrollada por [x04000](https://ko-fi.com/x04000).

## Capturas

<img src="docs/screenshots/overview-es.webp" alt="Resumen del mes con previsión, presupuesto y próximos cobros" width="100%">

<p>
  <img src="docs/screenshots/subscriptions-es.webp" alt="Lista de suscripciones con importe y próxima renovación" width="49%">
  <img src="docs/screenshots/calendar-es.webp" alt="Calendario con los cobros del mes" width="49%">
</p>

<p>
  <img src="docs/screenshots/dark-es.webp" alt="Resumen en tema oscuro" width="49%">
  <img src="docs/screenshots/mobile-overview-es.webp" alt="Resumen en el móvil" width="24%">
  <img src="docs/screenshots/mobile-calendar-es.webp" alt="Calendario en el móvil" width="24%">
</p>

Los datos de las capturas son de ejemplo.

## Qué hace

- Resumen del mes con presupuesto, próximos cobros, gráfica y reparto por categoría.
- Calendario de cobros y exportación de recordatorios a cualquier calendario (`.ics`).
- Suscripciones con pausa, periodo de prueba, búsqueda y filtros.
- Tickets con foto, tienda y mapa.
- Métodos de pago con lo que pasa por cada uno.
- Buscador rápido con <kbd>Ctrl</kbd> + <kbd>K</kbd> y bloqueo automático.
- 12 idiomas: español, inglés, catalán, gallego, euskera, francés, portugués, alemán, italiano, japonés, chino y ruso.

## Pasar los datos a otro dispositivo

En **Ajustes > Vincular** hay cuatro maneras. Todas trabajan con la copia cifrada, y en el dispositivo nuevo se elige «¿Ya usas GestionA?» en la primera pantalla.

| Manera                                           | Se actualiza sola                        | Dónde funciona             |
| ------------------------------------------------ | ---------------------------------------- | -------------------------- |
| Dropbox                                          | Sí, siempre, tras iniciar sesión una vez | Cualquier navegador        |
| Google Drive                                     | Sí, mientras Google renueve la sesión    | Cualquier navegador        |
| Enviar a otro dispositivo                        | No, es una copia puntual                 | Cualquier navegador        |
| Archivo sincronizado (iCloud, Dropbox, OneDrive) | Sí                                       | Chrome y Edge de ordenador |

<img src="docs/screenshots/link-es.webp" alt="Ajustes, pestaña Vincular, con Dropbox, Google Drive y copia cifrada" width="100%">

### Conectar Dropbox o Google Drive

Cada servicio pide una clave gratuita que identifica la aplicación. Hay dos formas de ponerla:

- **Cada persona, con la suya.** Pulsa **Cómo se hace**, junto al botón de conectar. La guía explica los pasos, da la dirección que hay que copiar y tiene el campo donde pegar la clave. En los demás dispositivos se usa la misma clave.
- **Quien publica la web, para todo el mundo.** Define `VITE_DROPBOX_APP_KEY` o `VITE_GOOGLE_CLIENT_ID` (mira `.env.example`) y vuelve a compilar. Así conectar es solo iniciar sesión. La clave propia de una persona tiene prioridad sobre esta.

Las dos claves son públicas. El **App secret** de Dropbox y el secreto de cliente de Google no se usan y no deben ponerse en la web.

| Servicio     | Dónde se crea                                                 | Dirección que se autoriza                                            |
| ------------ | ------------------------------------------------------------- | -------------------------------------------------------------------- |
| Dropbox      | [Consola de Dropbox](https://www.dropbox.com/developers/apps) | **Redirect URIs**, con barra final: `http://localhost:5173/`         |
| Google Drive | [Google Cloud](https://console.cloud.google.com/auth/clients) | **Orígenes de JavaScript**, sin barra final: `http://localhost:5173` |

En Dropbox la aplicación es de tipo **Scoped access** y **App folder**, con los permisos `account_info.read`, `files.metadata.read`, `files.content.read` y `files.content.write`, y con **Allow public clients** activado. En Google hay que habilitar **Google Drive API**; si la clave es para todo el mundo, publica la aplicación en producción con el permiso `drive.appdata`. Google puede pedir una verificación básica.

GestionA solo ve su propia carpeta en cada servicio. La sesión de Dropbox dura hasta que se desvincula. La de Google dura una hora: GestionA la renueva al escribir el PIN o al guardar un cambio, y si el navegador bloquea la ventana de Google hay que pulsar «Reanudar».

Si Google muestra `origin_mismatch`, la dirección autorizada no coincide con la del navegador (protocolo, dominio y puerto).

## Publicar en GitHub Pages

1. En el repositorio, abre **Settings > Pages** y en **Source** elige **GitHub Actions**.
2. Sube los cambios a `main`. El flujo de `.github/workflows/pages.yml` compila la web y la publica en cada subida; también se puede lanzar a mano en la pestaña **Actions**.

La dirección es `https://USUARIO.github.io/REPOSITORIO/`. Para que cualquiera conecte Dropbox o Google Drive sin crear su clave, añade `VITE_DROPBOX_APP_KEY` y `VITE_GOOGLE_CLIENT_ID` en **Settings > Secrets and variables > Actions > Variables**.

En Dropbox autoriza la dirección completa (`https://USUARIO.github.io/REPOSITORIO/`) y en Google solo el dominio (`https://USUARIO.github.io`).

## Privacidad

Los datos se cifran con AES-GCM y salen del dispositivo solo cuando se vinculan. Hay dos peticiones externas más: los iconos de los servicios conocidos se piden a Google por su dominio, y el mapa de un ticket carga imágenes de OpenStreetMap.

## Desarrollo

```sh
npm install
npm run dev
npm run lint
npm run build
```

Los textos están en `src/i18n/locales`. Para añadir un idioma, copia `es.json`, tradúcelo y añádelo a la lista `languages` de `src/i18n/core.js`.

## Licencia

GestionA se publica con la [licencia MIT](LICENSE): puedes usarla, modificarla y distribuirla si conservas el aviso de copyright.

Los nombres y logotipos de los servicios que aparecen en la aplicación pertenecen a sus dueños y no están cubiertos por esta licencia.
