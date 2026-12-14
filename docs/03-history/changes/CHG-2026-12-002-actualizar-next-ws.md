# CHG-2026-12-002 — Actualizar Next y ws por vulnerabilidades

| Campo | Valor |
|---|---|
| Estado | En producción |
| Fecha | 2026-12-13 |
| Rama | `feature/actualizar-next-ws` |
| Release | v1.12.0 |
| Tarea relacionada | CHG-2026-12-001, donde apareció el problema |
| Clasificación | S, riesgo alto por tocar `package.json` y `package-lock.json` |
| Revisores por ciclo | Ninguno: se hizo fuera de la fábrica, en la sesión de CHG-2026-12-001 |
| Diagnóstico | No |
| Informes | Ninguno |

## Pedido

> Haz esta tarea aquí: “Actualizar Next.js y ws por vulnerabilidades”

## Qué cambió

- `next` y `eslint-config-next` pasan de 16.4.4 a 16.4.6.
- `ws`, que llega por `@supabase/realtime-js`, pasa de 8.22.1 a 8.23.2. Solo cambia `package-lock.json`.
- `package-lock.json` declara la versión 1.11.0 del proyecto, igual que `package.json`. Había quedado en 1.7.1.

`npm audit --omit=dev` pasa de 2 vulnerabilidades (una alta y una moderada) a 0.

## Por qué

- Next 16.4.4 tiene siete avisos moderados, y `next build` y `next dev` fallaban de forma intermitente con `SecurityFatalError`.
- `npm audit` sugería 16.5.1, pero 16.4.5 ya corrige los siete avisos y 16.4.6 solo agrega arreglos. Se evitó el salto de versión menor, que trae cambios ajenos a la seguridad.

## Áreas afectadas

- Pantallas o flujos: toda la app, por el framework; Realtime de Supabase del lado del servidor, por `ws`.
- Archivos principales: `package.json`, `package-lock.json`
- Tablas, policies o funciones: ninguna

## Migraciones

Ninguna.

## Verificación

- Lint, tipos y tests: en verde. Build: en verde dos veces seguidas y sin la alerta.
- Servidor local con credenciales de prueba: `/login` y `/register` responden, y `/`, `/app` y `/app/<slug>/budget` sin sesión redirigen a `/login`.
- Todas las dependencias del lockfile cambiadas vienen del registro oficial.

## No verificado

El dueño pidió publicar v1.12.0 sin informar una prueba en develop. Todo lo de esta sección sigue sin verificar en producción.

- Login, renovación de sesión y pantallas con datos reales.
- Despliegue en Vercel y `npm ci` en Linux: los cubren el CI y el despliegue de develop.
- `npm audit signatures`: npm 10.1.0 falla por una clave vencida del registro.

## Qué vigilar

- Errores de sesión, redirección o hidratación después de desplegar.
- `npm audit` completo sigue reportando vulnerabilidades en dependencias de desarrollo, entre ellas `cross-spawn` y `tinypool`, críticas. No llegan a producción. Las de `vitest` exigen una versión mayor.

## Rollback

1. Revertir el commit o el merge, incluido `package-lock.json`, según `docs/01-engineering/traceability.md`.
2. Ejecutar `npm ci`. Vuelven las vulnerabilidades y el fallo intermitente del build.
3. No hay datos ni migraciones que compensar.

## Commits

```bash
git log --all --grep="Change-Id: CHG-2026-12-002"
```
