# GestionA

Aplicación PWA para gestionar suscripciones y tickets con almacenamiento local cifrado.

## Sincronización opcional con Google Drive

La sincronización usa OAuth para subir una copia cifrada de la bóveda al espacio privado de GestionA en Drive (`appDataFolder`). Google no recibe el PIN ni los datos sin cifrar. Cada dispositivo que se vincule debe usar la misma bóveda y su PIN. Si Drive contiene otra bóveda, GestionA pide el PIN de esa copia y confirma antes de reemplazar los datos locales.

Para habilitarla:

1. En Google Cloud, configura la pantalla de consentimiento, crea un cliente OAuth de tipo aplicación web y habilita Google Drive API. Usa ese mismo cliente en todos los dispositivos y despliegues de GestionA.
2. Añade los orígenes de desarrollo y producción de la aplicación a los orígenes JavaScript autorizados del cliente OAuth.
3. En cada instalación nueva de GestionA, abre **Ajustes**, pega el ID de cliente y guárdalo antes de conectar Drive. El ID se almacena cifrado en IndexedDB y luego viaja dentro de la bóveda sincronizada.
4. Conecta Drive desde **Ajustes**.

La app sincroniza cambios cuando recupera internet mientras la sesión autorizada siga activa. Por seguridad, el token OAuth solo se conserva en memoria: después de recargar la app o cuando Google lo caduque, hay que volver a autorizar Drive. Si caduca mientras se está offline, los cambios siguen en IndexedDB y se subirán al volver a autorizar.

## Desarrollo

```sh
npm install
npm run dev
```
