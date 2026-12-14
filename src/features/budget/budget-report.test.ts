import { describe, expect, it } from "vitest";

import {
  buildBudgetReport,
  hasBudgetedAmounts,
  hasUnsavedBudgetAmounts,
  toCssString,
  type BudgetReportLine,
} from "@/features/budget/budget-report";
import type { TransactionType } from "@/types/database";

function line(
  type: TransactionType,
  categoryName: string,
  amount: number,
  subcategoryName: string | null = null,
): BudgetReportLine {
  return {
    type,
    categoryId: categoryName,
    categoryName,
    subcategoryId: subcategoryName,
    subcategoryName,
    amount,
  };
}

describe("buildBudgetReport", () => {
  it("suma el monto directo y las subcategorías, y conserva el orden de las categorías", () => {
    const report = buildBudgetReport([
      line("expense", "Vivienda", 10),
      line("expense", "Vivienda", 80, "Alquiler"),
      line("expense", "Vivienda", 0, "Servicios"),
      line("expense", "Salud", 10),
      line("income", "Sueldo", 200),
    ]);

    expect(report.sections.map((section) => section.type)).toEqual(["income", "expense"]);
    expect(report.sections[1]).toEqual({
      type: "expense",
      total: 100,
      unbudgetedNames: [],
      categories: [
        {
          id: "Vivienda",
          name: "Vivienda",
          amount: 90,
          share: 0.9,
          details: [
            { key: "root", name: null, amount: 10 },
            { key: "Alquiler", name: "Alquiler", amount: 80 },
          ],
        },
        { id: "Salud", name: "Salud", amount: 10, share: 0.1, details: [] },
      ],
    });
  });

  it("no repite el detalle cuando solo hay monto directo en la categoría", () => {
    const report = buildBudgetReport([
      line("expense", "Vivienda", 50),
      line("expense", "Vivienda", 0, "Alquiler"),
    ]);

    expect(report.sections[0].categories[0].details).toEqual([]);
  });

  it("lista aparte las categorías sin presupuesto", () => {
    const report = buildBudgetReport([
      line("expense", "Regalos", 0),
      line("expense", "Mascotas", 0),
      line("expense", "Mascotas", 0, "Veterinaria"),
    ]);

    expect(report.sections[0]).toMatchObject({
      total: 0,
      categories: [],
      unbudgetedNames: ["Regalos", "Mascotas"],
    });
    expect(hasBudgetedAmounts(report)).toBe(false);
  });

  it("calcula el balance sin arrastrar error de punto flotante", () => {
    const report = buildBudgetReport([
      line("income", "Sueldo", 0.3),
      line("expense", "A", 0.1),
      line("expense", "B", 0.2),
    ]);

    expect(report.totals).toEqual({ income: 0.3, expense: 0.3, saving: 0, balance: 0 });
    expect(report.allocation?.segments.map((segment) => segment.kind)).toEqual(["expense"]);
    expect(report.allocation?.incomeLimit).toBeNull();
  });

  it("ignora las transferencias", () => {
    const report = buildBudgetReport([line("transfer", "Pase", 500), line("income", "Sueldo", 100)]);

    expect(report.sections.map((section) => section.type)).toEqual(["income"]);
    expect(report.totals.balance).toBe(100);
  });
});

describe("reparto de los ingresos", () => {
  it("completa la barra con lo que falta asignar", () => {
    const { allocation } = buildBudgetReport([
      line("income", "Sueldo", 100),
      line("expense", "Vivienda", 50),
      line("saving", "Fondo", 25),
    ]);

    expect(allocation).toEqual({
      incomeLimit: null,
      segments: [
        { kind: "expense", incomeShare: 0.5, start: 0, width: 0.5 },
        { kind: "saving", incomeShare: 0.25, start: 0.5, width: 0.25 },
        { kind: "unassigned", incomeShare: 0.25, start: 0.75, width: 0.25 },
      ],
    });
  });

  it("marca dónde termina el ingreso cuando se asignó de más", () => {
    const { allocation, totals } = buildBudgetReport([
      line("income", "Sueldo", 100),
      line("expense", "Vivienda", 150),
      line("saving", "Fondo", 50),
    ]);

    expect(totals.balance).toBe(-100);
    expect(allocation?.incomeLimit).toBe(0.5);
    expect(allocation?.segments).toEqual([
      { kind: "expense", incomeShare: 1.5, start: 0, width: 0.75 },
      { kind: "saving", incomeShare: 0.5, start: 0.75, width: 0.25 },
    ]);
  });

  it("no arma el gráfico sin ingresos o sin nada asignado", () => {
    expect(buildBudgetReport([line("expense", "Vivienda", 10)]).allocation).toBeNull();
    expect(buildBudgetReport([line("income", "Sueldo", 10)]).allocation).toBeNull();
  });
});

describe("hasUnsavedBudgetAmounts", () => {
  it("no cuenta como cambio el formateo al salir de un campo", () => {
    const saved = [{ amount: 1234.5 }, { amount: null }];

    expect(hasUnsavedBudgetAmounts([{ amount: "1.234,5" }, { amount: "0" }], saved)).toBe(false);
    expect(hasUnsavedBudgetAmounts(undefined, undefined)).toBe(false);
  });

  it("detecta montos cambiados, agregados o borrados", () => {
    expect(hasUnsavedBudgetAmounts([{ amount: "1.235" }], [{ amount: 1234 }])).toBe(true);
    expect(hasUnsavedBudgetAmounts([{ amount: "10" }], [{ amount: null }])).toBe(true);
    expect(hasUnsavedBudgetAmounts([{ amount: "" }], [{ amount: 10 }])).toBe(true);
  });
});

describe("toCssString", () => {
  it("escapa comillas, barras, etiquetas y emojis", () => {
    expect(toCssString("Casa 1")).toBe('"Casa\\20 1"');
    expect(toCssString('"; } </style>')).not.toMatch(/[;}<>/]/);
    expect(toCssString("🏠")).toBe('"\\1f3e0 "');
  });
});
