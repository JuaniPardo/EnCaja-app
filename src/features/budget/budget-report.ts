import { parseBudgetAmount } from "@/features/budget/amount-format";
import { roundMoney } from "@/features/dashboard/lib/dashboard-math";
import type { TransactionType } from "@/types/database";

export type BudgetReportType = Exclude<TransactionType, "transfer">;

export type BudgetReportLine = {
  type: TransactionType;
  categoryId: string;
  categoryName: string;
  subcategoryId: string | null;
  subcategoryName: string | null;
  amount: number;
};

export type BudgetReportDetail = {
  key: string;
  // null es el monto cargado directo en la categoría.
  name: string | null;
  amount: number;
};

export type BudgetReportCategory = {
  id: string;
  name: string;
  amount: number;
  share: number;
  details: BudgetReportDetail[];
};

export type BudgetReportSection = {
  type: BudgetReportType;
  total: number;
  categories: BudgetReportCategory[];
  unbudgetedNames: string[];
};

export type BudgetAllocationSegment = {
  kind: "expense" | "saving" | "unassigned";
  incomeShare: number;
  start: number;
  width: number;
};

export type BudgetAllocation = {
  segments: BudgetAllocationSegment[];
  // Dónde termina el ingreso dentro de la barra; null si lo asignado no lo supera.
  incomeLimit: number | null;
};

export type BudgetReport = {
  totals: Record<BudgetReportType, number> & { balance: number };
  sections: BudgetReportSection[];
  allocation: BudgetAllocation | null;
};

type BudgetAmountItem = { amount?: unknown } | undefined;

const REPORT_TYPES: BudgetReportType[] = ["income", "expense", "saving"];

function sumAmounts(rows: Array<{ amount: number }>) {
  return roundMoney(rows.reduce((total, row) => total + row.amount, 0));
}

function buildSection(type: BudgetReportType, lines: BudgetReportLine[]): BudgetReportSection | null {
  const linesByCategory = new Map<string, BudgetReportLine[]>();
  for (const line of lines) {
    if (line.type === type) {
      linesByCategory.set(line.categoryId, [...(linesByCategory.get(line.categoryId) ?? []), line]);
    }
  }

  if (linesByCategory.size === 0) {
    return null;
  }

  const total = sumAmounts([...linesByCategory.values()].flat());
  const categories: BudgetReportCategory[] = [];
  const unbudgetedNames: string[] = [];

  for (const [id, categoryLines] of linesByCategory) {
    const name = categoryLines[0].categoryName;
    const budgetedLines = categoryLines.filter((line) => line.amount > 0);

    if (budgetedLines.length === 0) {
      unbudgetedNames.push(name);
      continue;
    }

    const amount = sumAmounts(budgetedLines);
    categories.push({
      id,
      name,
      amount,
      share: amount / total,
      details: budgetedLines.some((line) => line.subcategoryId !== null)
        ? budgetedLines.map((line) => ({
            key: line.subcategoryId ?? "root",
            name: line.subcategoryName,
            amount: line.amount,
          }))
        : [],
    });
  }

  return { type, total, categories, unbudgetedNames };
}

function buildAllocation({ income, expense, saving, balance }: BudgetReport["totals"]): BudgetAllocation | null {
  const assigned = expense + saving;
  if (income <= 0 || assigned <= 0) {
    return null;
  }

  const scale = Math.max(income, assigned);
  const amounts = [
    { kind: "expense", amount: expense },
    { kind: "saving", amount: saving },
    { kind: "unassigned", amount: balance },
  ] as const;

  let start = 0;
  const segments: BudgetAllocationSegment[] = [];
  for (const { kind, amount } of amounts) {
    if (amount > 0) {
      const width = amount / scale;
      segments.push({ kind, incomeShare: amount / income, start, width });
      start += width;
    }
  }

  return { segments, incomeLimit: balance < 0 ? income / scale : null };
}

export function buildBudgetReport(lines: BudgetReportLine[]): BudgetReport {
  const sections = REPORT_TYPES.map((type) => buildSection(type, lines)).filter(
    (section): section is BudgetReportSection => section !== null,
  );
  const totalOf = (type: BudgetReportType) =>
    sections.find((section) => section.type === type)?.total ?? 0;

  const income = totalOf("income");
  const expense = totalOf("expense");
  const saving = totalOf("saving");
  const totals = { income, expense, saving, balance: roundMoney(income - (expense + saving)) };

  return { totals, sections, allocation: buildAllocation(totals) };
}

export function hasBudgetedAmounts(report: BudgetReport) {
  return report.sections.some((section) => section.total > 0);
}

// isDirty no alcanza: salir de un campo sin tocarlo cambia el número guardado por su texto formateado.
export function hasUnsavedBudgetAmounts(
  currentItems: ReadonlyArray<BudgetAmountItem> = [],
  savedItems: ReadonlyArray<BudgetAmountItem> = [],
) {
  const readAmount = (item: BudgetAmountItem) => parseBudgetAmount(item?.amount) ?? 0;

  return currentItems.some((item, index) => readAmount(item) !== readAmount(savedItems[index]));
}

// Escapa todo lo que no sea alfanumérico para poder usar texto del usuario en `content`.
export function toCssString(value: string) {
  const escaped = Array.from(value, (char) =>
    /[A-Za-z0-9]/.test(char) ? char : `\\${char.codePointAt(0)?.toString(16)} `,
  ).join("");

  return `"${escaped}"`;
}
