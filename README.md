# Thalos Web

Centro de control web de **Thalos** para consultar la telemetría del robot en tiempo real. Incluye una página de inicio y un dashboard con radar, matriz térmica y estado de los sensores, con una interfaz adaptada a pantallas pequeñas.

## Funcionalidades

- Radar en vista espejo con hasta seis objetivos y detalle de posición, distancia, velocidad y ángulo.
- Matriz térmica AMG8831 de 8 × 8 con escala automática de temperatura.
- Distancias de los sensores VL izquierdo, central y derecho en centímetros.
- Estado de conexión del robot, antigüedad de las lecturas y motivo de parada calculado a partir de los sensores.
- Registro de eventos y actividad de la sesión.

La web lee Firebase Realtime Database mediante autenticación anónima. No envía órdenes al robot ni escribe mediciones. El motivo de parada es un indicador visual; no confirma que las ruedas se hayan detenido.

## Tecnologías

TypeScript, React 19, Expo SDK 58, Expo Router, React Native Web, Firebase y SVG. Expo se utiliza para ejecutar y compilar la página web; la plataforma habilitada es `web`.

## Ejecutar en local

Requiere **Node.js 24 LTS** y npm.

```bash
npm ci
cp .env.example .env.local
```

Completa `.env.local` con la configuración pública de tu aplicación web de Firebase:

| Variable | Uso |
| --- | --- |
| `EXPO_PUBLIC_FIREBASE_API_KEY` | Clave pública de la aplicación Firebase. |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | Dominio de autenticación. |
| `EXPO_PUBLIC_FIREBASE_DATABASE_URL` | URL HTTPS de Realtime Database. |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | Identificador del proyecto. |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | Identificador de la aplicación web. |
| `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` | Opcional: bucket del proyecto. |
| `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Opcional: identificador de mensajería. |
| `EXPO_PUBLIC_TELEMETRY_DEVICE_ID` | Robot que se consulta; por defecto, `robot-01`. |

En Firebase Authentication debe estar habilitado el proveedor **Anónimo**. Las reglas de Realtime Database deben permitir a ese usuario leer la telemetría correspondiente.

```bash
npm start
```

Abre la dirección local indicada en la terminal. La portada está en `/` y el centro de control en `/dashboard`. Después de cambiar las variables de entorno, reinicia el servidor.

## Compilar y previsualizar

```bash
npm run build
npm run preview
```

La compilación genera el sitio estático en `dist/`, con un HTML por ruta. Puedes publicar esa carpeta en un alojamiento de sitios estáticos que resuelva `/dashboard` a `dashboard.html`. Las variables de entorno deben estar configuradas antes de compilar; para cambiarlas en producción, genera una nueva compilación. Consulta la [guía de publicación de Expo](https://docs.expo.dev/guides/publishing-websites/).

## Estructura

```text
assets/images/     Logotipo y favicon
src/
  app/             Rutas y navegación
  components/      Componentes de la interfaz
  constants/       Colores, tipografía y configuración del radar
  hooks/           Suscripciones y estado de la telemetría
  lib/             Firebase, validación y procesamiento de sensores
tests/             Pruebas de los datos y sus validadores
app.json           Configuración de Expo para web
.env.example       Variables de entorno de referencia
```

La telemetría se consulta en `telemetry/devices/<deviceId>/status`, `uart`, `sensors/amg8831` y en `telemetry/events`. Las lecturas de sensores vencen a los 5 segundos y el estado de la ESP32 a los 15 segundos. La conexión se pausa al salir del dashboard o dejar la página en segundo plano.

## Verificación

```bash
npm run lint
npm run typecheck
npm test
```

Las pruebas comprueban los formatos UART, base64, radar, temperaturas, distancias y motivos de parada sin conectarse a Firebase.

## Configuración y licencia

`.env.local`, las dependencias y los archivos generados están excluidos de Git. Las variables `EXPO_PUBLIC_` se incluyen en el JavaScript del navegador: usa solo la configuración pública de Firebase y protege los datos con sus reglas de acceso. Las contraseñas del dispositivo y las cuentas de servicio no forman parte de esta configuración.

Licencia [MIT](LICENSE).
