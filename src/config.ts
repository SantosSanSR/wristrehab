/**
 * URL base de la API REST del Arduino.
 * Cámbiala con la variable de entorno VITE_API_BASE_URL (archivo .env)
 * o editando el valor por defecto de abajo. También se puede cambiar
 * en tiempo de ejecución desde el panel "Conexión" de la app.
 */
export const API_BASE_URL: string =
  (import.meta.env["VITE_API_BASE_URL"] as string | undefined)?.trim() || "http://192.168.4.1";
