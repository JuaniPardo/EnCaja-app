"use client";

import { useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Button } from "@mantine/core";
import { notifications } from "@mantine/notifications";

import { hasBudgetedAmounts, type BudgetReport } from "@/features/budget/budget-report";
import { BudgetPrintSheet } from "@/features/budget/components/budget-print-sheet";
import { useI18n } from "@/features/i18n/provider";

import classes from "./budget-print-sheet.module.css";

type BudgetExportProps = {
  report: BudgetReport;
  workspaceName: string;
  periodLabel: string;
  currencyFormatter: Intl.NumberFormat;
  hasUnsavedChanges: boolean;
  disabled: boolean;
};

// El navegador propone el título del documento como nombre del PDF.
function printWithTitle(title: string) {
  const previousTitle = document.title;
  window.addEventListener(
    "afterprint",
    () => {
      document.title = previousTitle;
    },
    { once: true },
  );
  document.title = title;
  window.print();
}

export function BudgetExport({
  report,
  workspaceName,
  periodLabel,
  currencyFormatter,
  hasUnsavedChanges,
  disabled,
}: BudgetExportProps) {
  const { t } = useI18n();
  const [generatedAt, setGeneratedAt] = useState(() => new Date());
  const canExport = !disabled && hasBudgetedAmounts(report);

  const handleExport = () => {
    if (hasUnsavedChanges) {
      notifications.show({
        color: "yellow",
        title: t("budget.export.unsavedTitle"),
        message: t("budget.export.unsavedMessage"),
      });
      return;
    }

    flushSync(() => setGeneratedAt(new Date()));
    printWithTitle(`${t("budget.title")} - ${workspaceName} - ${periodLabel}`);
  };

  return (
    <>
      <Button variant="light" size="xs" onClick={handleExport} disabled={!canExport}>
        {t("budget.export.action")}
      </Button>

      {/* Queda montada y oculta en vez de crearse al exportar: Safari en iOS avisa que terminó de imprimir antes de generar la vista previa. */}
      {canExport && !hasUnsavedChanges
        ? createPortal(
            <article className={classes.sheet}>
              <BudgetPrintSheet
                report={report}
                workspaceName={workspaceName}
                periodLabel={periodLabel}
                generatedAt={generatedAt}
                currencyFormatter={currencyFormatter}
              />
            </article>,
            document.body,
          )
        : null}
    </>
  );
}
