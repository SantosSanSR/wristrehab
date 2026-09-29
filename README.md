# Rehabilitador de muñeca — panel de control

App web (React + Vite + TypeScript) para controlar un rehabilitador de muñeca con Arduino UNO R4 WiFi y servos Dynamixel XM430 mediante su API REST local (HTTP/JSON con `fetch`). No requiere backend en la nube, ni cuentas, ni Lovable para ejecutarse.

## Requisitos
- Node.js 20 o superior y npm
- La computadora/celular conectada a la misma red WiFi que el Arduino (p. ej. su punto de acceso `192.168.4.1`)

## Instalación y uso
```sh
git clone <url-del-repositorio>
cd <carpeta>
npm install
npm run dev      # servidor de desarrollo
npm run build    # build de producción
npm run preview  # probar el build
```

## Configurar la URL de la API del Arduino
Tres opciones (de mayor a menor prioridad):
1. En la app: botón **Conexión** → escribe la dirección y desactiva "Simulación".
2. Variable de entorno: copia `.env.example` a `.env` y ajusta `VITE_API_BASE_URL=http://192.168.4.1`.
3. Valor por defecto en `src/config.ts`.

El modo simulación permite probar la interfaz sin el equipo.

## Endpoints esperados
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/status` | Estado en tiempo real (consultado cada ~200 ms) |
| GET/POST | `/api/config` | Leer / guardar `{ arm, therapy, repetitions, speed, toleranceDeg, reducedRange }` |
| POST | `/api/start` | Iniciar terapia |
| POST | `/api/pause` | Pausar |
| POST | `/api/stop` | Detener |
| POST | `/api/home` | Regresar a posición neutra |

Ejemplo de respuesta de `/api/status`: ver el tipo `RehabStatus` en `src/lib/rehab/types.ts`.
El Arduino debe permitir CORS (`Access-Control-Allow-Origin: *`) y responder a las peticiones `OPTIONS`.

## Estructura
- `src/config.ts` — URL base de la API
- `src/lib/rehab/api.ts` — servicio API (`getStatus`, `postConfig`, `startTherapy`, `pauseTherapy`, `stopTherapy`, `goHome`)
- `src/lib/rehab/types.ts` — tipos y rangos de cada servo
- `src/lib/rehab/useRehab.ts` — estado y conexión (hook)
- `src/lib/rehab/simulator.ts` — simulador del equipo
- `src/components/rehab/` — componentes de interfaz
- `src/routes/` — páginas

Nota: la compilación usa Vite con TanStack Start; la salida de producción se genera en `.output/` (sitio estático en `.output/public`).
