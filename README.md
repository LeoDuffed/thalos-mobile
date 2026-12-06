# Thalos Mobile

Aplicación móvil de Thalos con React Native, Expo y TypeScript. Comparte la identidad visual, el proyecto de Firebase y el formato de telemetría de [thalos-web](https://github.com/LeoDuffed/thalos-web).

## Cómo funciona

La ESP32 publica el flujo UART de la PCB en Firebase Realtime Database. La app inicia sesión anónima y escucha `telemetry/devices/robot-01/status`, `uart`, `sensors/amg8831` y los eventos de `telemetry/events`. Usa la misma base e identificador que la web. No escribe mediciones ni utiliza las credenciales del dispositivo.

El Centro de control ofrece las mismas vistas y datos del dashboard web, adaptados al teléfono:

- Pestañas **Radar** y **Matriz térmica**, alineadas a la derecha.
- Radar en espejo con hasta seis objetivos fusionados y retención visual de 1,5 s ante pérdidas breves.
- Resumen de objetivos, distancia más cercana, última lectura y motivo de parada.
- Distancias de los VL izquierdo, central y derecho en **cm**; sin una lectura reciente muestran `sin deteccion`.
- Selección y detalle de objetivos, tabla con origen LD1/LD2, coordenadas, distancia, velocidad y ángulo.
- Registro de eventos y actividad de esta sesión; detalle técnico desplegable con firmware, WiFi y estadísticas UART.
- Matriz AMG de 8 × 8 con solo colores y escala de frío a caliente, conservando la orientación del sensor de la web.

El motivo de parada muestra **Objeto** cuando lo detecta un VL y **Humano** cuando lo detecta un LD; el detalle conserva el sensor y la distancia. Aplica los mismos criterios visuales: centro VL a **10 cm o menos**, laterales a **5 cm o menos**, y LD a **2 m o menos** cuando ningún VL cumple su umbral. La prioridad es centro, izquierdo, derecho, LD. Este indicador se calcula con lecturas recientes; no modifica el control físico ni confirma por sí solo que las ruedas se hayan detenido.

Cada sensor conserva su propia hora de captura. Las lecturas vencen a los 5 s y el reporte de la ESP a los 15 s. Los latidos no rejuvenecen los datos; los cambios de sesión descartan lecturas del arranque anterior. La matriz caducada se conserva como referencia con una etiqueta de lectura anterior. La app deja de mantener Firebase abierto al salir del panel o pasar a segundo plano y se suscribe de nuevo al regresar.

La portada conserva una ilustración del radar sin objetivos. La escala de 6 m y ±60° es una referencia; T1–T6 son ranuras por lectura y no identidades de personas. La resolución permanece sin dato cuando la PCB no la envía.

## Configurar y ejecutar

Requiere Node.js LTS 22.18 o posterior, para ejecutar también las pruebas de TypeScript.

```bash
npm install
cp .env.example .env.local
```

Completa `.env.local` con la configuración pública de la misma aplicación web de Firebase que utiliza `thalos-web`. Los nombres `VITE_` cambian a `EXPO_PUBLIC_`. `EXPO_PUBLIC_TELEMETRY_DEVICE_ID` selecciona el robot y usa `robot-01` por defecto.

El acceso Anónimo de Firebase Authentication debe estar habilitado. Las reglas existentes deben permitir que un usuario autenticado lea `telemetry`; solo la cuenta del dispositivo debe poder escribir las mediciones. No hace falta abrir las reglas ni copiar la contraseña de la ESP32.

```bash
npx expo start
```

Abre el QR con Expo Go. Si la red bloquea la conexión local, usa `npx expo start --tunnel`. En iPhone, la terminal y Expo Go deben iniciar sesión en la misma cuenta de Expo (`npx expo login`). Después de cambiar las variables, recarga completamente la app. Si el servidor estaba abierto antes de crear `.env.local`, reinícialo.

No se crean datos de ejemplo ni se modifica la base de datos al abrir la app. Las muestras que usan las pruebas viven únicamente dentro de `tests/`.

## Archivos principales

- `src/lib/firebase-config.ts`: valida la configuración y el identificador del robot.
- `src/lib/firebase.ts`: prepara Firebase y el acceso anónimo de lectura.
- `src/lib/firebase-auth.native.ts`: conserva la sesión anónima en iPhone y Android.
- `src/lib/firebase-auth.ts`: prepara la sesión al abrir la versión web.
- `src/hooks/use-telemetry.ts`: escucha las lecturas, gestiona errores y pausa la conexión al salir del panel o mandar la app a segundo plano.
- `src/lib/telemetry.ts`: valida las mediciones, calcula distancia y ángulo y distingue datos recientes de antiguos.
- `src/app/dashboard.tsx`: presenta las mediciones y los estados del sistema.
- `src/components/radar-field.tsx`: dibuja el campo y las detecciones en vista espejo.
- `src/app/index.tsx`: pantalla de inicio.
- `src/app/_layout.tsx`: navegación y tipografía Geist.

La conexión usa Firebase JS SDK y funciona con Expo Go. No requiere agregar archivos nativos ni generar otro backend. Los validadores UART, VL, AMG y de persistencia se portaron desde la web. El codec base64 no depende de `atob`, `btoa` ni `Buffer` en el runtime nativo. Expo SDK 58 proporciona `TextDecoder` para reconstruir UTF-8 incluso cuando cruza varios bloques. No se inventan mediciones.

## Verificar

```bash
npm run lint
npm run typecheck
npm test
```

Las pruebas cubren el contrato de la web: bloques base64, cortes UTF-8/CRLF, seis objetivos, cambios de sesión, persistencia, 64 píxeles AMG, distancias VL en cm y los límites exactos de parada. Incluyen también las lecturas legadas, fechas futuras, vista espejo y configuración. No contactan a Firebase.

## Configuración local

`.env.local` está excluido de Git y `.env.example` contiene únicamente campos vacíos. Las variables `EXPO_PUBLIC_` se incluyen en la app compilada; la configuración de Firebase identifica el proyecto y no sustituye las reglas de seguridad. No pongas contraseñas, tokens de la ESP32, cuentas de servicio ni llaves privadas en esas variables.

Referencias: [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/), [codificación de texto](https://docs.expo.dev/versions/v58.0.0/sdk/expo/#encoding-apis), [SVG en Expo](https://docs.expo.dev/versions/v58.0.0/sdk/svg/), [Firebase en Expo](https://docs.expo.dev/guides/using-firebase/), [variables de entorno](https://docs.expo.dev/guides/environment-variables/) y [lectura en tiempo real](https://firebase.google.com/docs/database/web/read-and-write).
