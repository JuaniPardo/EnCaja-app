# CHG-2026-12-001 — Exportar el presupuesto a PDF

| Campo | Valor |
|---|---|
| Estado | En producción |
| Fecha | 2026-12-13 |
| Rama | `feature/exportar-presupuesto-pdf` |
| Release | v1.12.0 |
| Tarea relacionada | Ninguna |
| Clasificación | M, riesgo bajo |
| Revisores por ciclo | Ninguno: se hizo fuera de la fábrica por decisión del usuario |
| Diagnóstico | No |
| Informes | Ninguno |

## Pedido

> Estoy notando que una feat muy interesante seria tener la posibilidad de exportar el presupuesto (budget) desde la pagia en que setea. Esta exportacion deberia ser a PDF, y con un formato pensado para facilitar la lectura. No una copia literal de la pagina, que esta pensada para la carga de data. Un pdf optimizado, puede tener un poco de color, y tal vez algun grafico

## Qué cambió

La pantalla de presupuesto tiene un botón "Exportar PDF". Abre la impresión del navegador con una hoja A4 propia: período, caja, totales, reparto de los ingresos y detalle por categoría y subcategoría.

## Por qué

Decisiones del usuario: solo lo previsto, hoja de impresión del navegador en vez de una librería de PDF, y guardar o revertir antes de exportar.

- La hoja queda montada y oculta mientras se puede exportar, por eso imprimir con el atajo del navegador también la usa.
- Los cambios sin guardar se detectan comparando montos, porque `isDirty` se activa con solo salir de un campo.

## Áreas afectadas

- Pantallas o flujos: presupuesto
- Archivos principales: `src/features/budget/budget-report.ts`, `src/features/budget/components/budget-export.tsx`, `src/features/budget/components/budget-print-sheet.tsx`
- Tablas, policies o funciones: ninguna

## Migraciones

Ninguna.

## Verificación

- Lint, tipos, tests y build: en verde. El build falló dos veces al terminar con `SecurityFatalError`, porque Next.js 16.4.4 tiene vulnerabilidades conocidas previas a este cambio, y pasó al repetirlo. Se resolvió en CHG-2026-12-002.
- UI: PDF generados con Chrome desde la página, con datos inventados: corto, largo de varias páginas, modo oscuro, inglés, BOB, sobreasignado y en escala de grises.
- Seguridad: el nombre de la caja se escapa antes de usarse en el CSS del pie de página.
- Ciclos de corrección usados: no aplica

## No verificado

El dueño pidió publicar v1.12.0 sin informar una prueba en develop. Todo lo de esta sección sigue sin verificar en producción.

- Safari en iPhone y en Mac, y Firefox.
- El flujo con datos reales.

## Qué vigilar

- En Safari puede faltar el pie con el número de página.
- Impresión en blanco o con la pantalla de carga en lugar de la hoja.

## Rollback

Revertir el merge o el commit. No hay datos ni migraciones que compensar.

## Commits

```bash
git log --all --grep="Change-Id: CHG-2026-12-001"
```
