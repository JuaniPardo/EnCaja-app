import { useId } from "react";

import { resolveBudgetBalanceSummary } from "@/features/budget/balance-summary";
import {
  toCssString,
  type BudgetAllocation,
  type BudgetAllocationSegment,
  type BudgetReport,
  type BudgetReportSection,
} from "@/features/budget/budget-report";
import { mapTransactionTypeLabel } from "@/features/i18n/formatting";
import { useI18n } from "@/features/i18n/provider";
import { createPercentFormatter, formatPercentValue } from "@/features/insights/intl";
import { transactionTypeColorCssVar } from "@/features/transactions/type-colors";

import classes from "./budget-print-sheet.module.css";

type BudgetPrintSheetProps = {
  report: BudgetReport;
  workspaceName: string;
  periodLabel: string;
  generatedAt: Date;
  currencyFormatter: Intl.NumberFormat;
};

// Hasta esta cantidad de renglones, la sección pasa entera a la página siguiente en vez de partirse.
const MAX_ROWS_KEPT_TOGETHER = 10;

const toPercent = (fraction: number) => `${fraction * 100}%`;

function formatShare(share: number, percentFormatter: Intl.NumberFormat) {
  return share > 0 && share < 0.005
    ? `<${formatPercentValue(0.01, percentFormatter)}`
    : formatPercentValue(share, percentFormatter);
}

function buildPageRules(footer: string) {
  return `
    @page { size: A4; margin: 14mm 15mm 16mm; }
    @page {
      @bottom-left { content: ${toCssString(footer)}; font: 8pt sans-serif; }
      @bottom-right { content: counter(page) " / " counter(pages); font: 8pt sans-serif; }
    }
  `;
}

export function BudgetPrintSheet({
  report,
  workspaceName,
  periodLabel,
  generatedAt,
  currencyFormatter,
}: BudgetPrintSheetProps) {
  const { intlLocale, t } = useI18n();
  const percentFormatter = createPercentFormatter(intlLocale);
  const { totals, sections, allocation } = report;
  const balance = resolveBudgetBalanceSummary(totals.balance);
  const generatedDate = new Intl.DateTimeFormat(intlLocale, { dateStyle: "long" }).format(generatedAt);

  const shareOfIncome = (amount: number) =>
    totals.income > 0
      ? t("budget.export.shareOfIncome", undefined, {
          percent: formatShare(amount / totals.income, percentFormatter),
        })
      : null;

  return (
    <>
      <style>{buildPageRules(`Encaja · ${workspaceName} · ${periodLabel}`)}</style>

      <header className={classes.header}>
        {/* eslint-disable-next-line @next/next/no-img-element -- next/image difiere la carga y la hoja está oculta hasta imprimir. */}
        <img src="/logo-EnCaja.svg" alt="" className={classes.logo} />
        <div className={classes.heading}>
          <p className={classes.muted}>
            {t("budget.title")} · {workspaceName}
          </p>
          <h1>{periodLabel}</h1>
        </div>
        <p className={classes.muted}>{t("budget.export.generatedOn", undefined, { date: generatedDate })}</p>
      </header>

      <dl className={classes.totals}>
        <Total
          label={t("budget.global.income")}
          value={currencyFormatter.format(totals.income)}
          detail={t("budget.export.plannedForMonth")}
          color={transactionTypeColorCssVar("income", 7)}
        />
        <Total
          label={t("budget.global.expense")}
          value={currencyFormatter.format(totals.expense)}
          detail={shareOfIncome(totals.expense)}
          color={transactionTypeColorCssVar("expense", 7)}
        />
        <Total
          label={t("budget.global.saving")}
          value={currencyFormatter.format(totals.saving)}
          detail={shareOfIncome(totals.saving)}
          color={transactionTypeColorCssVar("saving", 7)}
        />
        <Total
          label={t("budget.global.balance")}
          value={currencyFormatter.format(totals.balance)}
          detail={t(`budget.balanceStatus.${balance.status}`)}
        />
      </dl>

      {allocation ? (
        <AllocationChart
          allocation={allocation}
          percentFormatter={percentFormatter}
          overMessage={
            balance.status === "overassigned"
              ? t(balance.messageKey, undefined, { amount: currencyFormatter.format(balance.amount) })
              : null
          }
        />
      ) : null}

      {sections.map((section) => (
        <SectionTable
          key={section.type}
          section={section}
          currencyFormatter={currencyFormatter}
          percentFormatter={percentFormatter}
        />
      ))}
    </>
  );
}

function Total({
  label,
  value,
  detail,
  color,
}: {
  label: string;
  value: string;
  detail: string | null;
  color?: string;
}) {
  return (
    <div>
      <dt>
        {color ? (
          <svg className={classes.swatch} aria-hidden>
            <rect width="100%" height="100%" rx="2" style={{ fill: color }} />
          </svg>
        ) : null}
        {label}
      </dt>
      <dd className={classes.totalValue}>{value}</dd>
      {detail ? <dd className={classes.totalDetail}>{detail}</dd> : null}
    </div>
  );
}

function AllocationChart({
  allocation,
  percentFormatter,
  overMessage,
}: {
  allocation: BudgetAllocation;
  percentFormatter: Intl.NumberFormat;
  overMessage: string | null;
}) {
  const { t } = useI18n();
  const savingPatternId = useId();

  // El rayado distingue los segmentos al imprimir en blanco y negro.
  const fills: Record<BudgetAllocationSegment["kind"], string> = {
    expense: transactionTypeColorCssVar("expense", 7),
    saving: `url(#${savingPatternId})`,
    unassigned: "var(--mantine-color-gray-4)",
  };
  const labels: Record<BudgetAllocationSegment["kind"], string> = {
    expense: t("budget.global.expense"),
    saving: t("budget.global.saving"),
    unassigned: t("budget.balanceStatus.remaining"),
  };

  return (
    <section className={classes.allocation}>
      <h2>{t("budget.export.allocationTitle")}</h2>
      <svg className={classes.allocationBar} aria-hidden>
        <defs>
          <pattern id={savingPatternId} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="7" height="7" style={{ fill: transactionTypeColorCssVar("saving", 7) }} />
            <rect width="1.5" height="7" style={{ fill: "var(--mantine-color-white)" }} />
          </pattern>
        </defs>
        {allocation.segments.map((segment) => (
          <rect
            key={segment.kind}
            className={classes.segment}
            x={toPercent(segment.start)}
            width={toPercent(segment.width)}
            height="100%"
            rx="4"
            style={{ fill: fills[segment.kind] }}
          />
        ))}
        {allocation.incomeLimit !== null ? (
          <line
            className={classes.incomeLimit}
            x1={toPercent(allocation.incomeLimit)}
            x2={toPercent(allocation.incomeLimit)}
            y1="0"
            y2="100%"
          />
        ) : null}
      </svg>

      <ul className={classes.legend}>
        {allocation.segments.map((segment) => (
          <li key={segment.kind}>
            <svg className={classes.swatch} aria-hidden>
              <rect width="100%" height="100%" rx="2" style={{ fill: fills[segment.kind] }} />
            </svg>
            {labels[segment.kind]} <strong>{formatShare(segment.incomeShare, percentFormatter)}</strong>
          </li>
        ))}
        {allocation.incomeLimit !== null ? (
          <li>
            <svg className={classes.swatch} aria-hidden>
              <line className={classes.incomeLimit} x1="50%" x2="50%" y1="0" y2="100%" />
            </svg>
            {t("budget.export.incomeLimit")}
          </li>
        ) : null}
      </ul>
      {overMessage ? <p className={classes.overMessage}>{overMessage}</p> : null}
    </section>
  );
}

function SectionTable({
  section,
  currencyFormatter,
  percentFormatter,
}: {
  section: BudgetReportSection;
  currencyFormatter: Intl.NumberFormat;
  percentFormatter: Intl.NumberFormat;
}) {
  const { intlLocale, t } = useI18n();
  const typeLabel = mapTransactionTypeLabel(section.type, t, { plural: true });
  const color = transactionTypeColorCssVar(section.type, 7);
  const rowCount = section.categories.reduce((count, category) => count + 1 + category.details.length, 0);
  const isShort = rowCount <= MAX_ROWS_KEPT_TOGETHER;

  const totalRow = (
    <tr className={classes.sectionTotal}>
      <th scope="row" colSpan={2}>
        {t("budget.export.total", undefined, { type: typeLabel.toLocaleLowerCase(intlLocale) })}
      </th>
      <td className={classes.amount}>{currencyFormatter.format(section.total)}</td>
    </tr>
  );

  return (
    <section className={isShort ? `${classes.section} ${classes.keepTogether}` : classes.section}>
      <table>
        <thead>
          <tr style={{ borderColor: color }}>
            <th scope="col" className={classes.sectionTitle}>
              {typeLabel}
            </th>
            <th scope="col">{t("budget.export.shareOfTotal")}</th>
            <th scope="col" className={classes.amount}>
              {t("budget.export.planned")}
            </th>
          </tr>
        </thead>
        {section.categories.map((category, index) => (
          <tbody key={category.id}>
            <tr className={classes.category}>
              <th scope="row">{category.name}</th>
              <td>
                <svg className={classes.shareBar} aria-hidden>
                  <rect width="100%" height="100%" rx="2" style={{ fill: "var(--mantine-color-gray-2)" }} />
                  <rect width={toPercent(category.share)} height="100%" rx="2" style={{ fill: color }} />
                </svg>
                {formatShare(category.share, percentFormatter)}
              </td>
              <td className={classes.amount}>{currencyFormatter.format(category.amount)}</td>
            </tr>
            {category.details.map((detail) => (
              <tr key={detail.key} className={classes.detail}>
                <th scope="row" colSpan={2}>
                  {detail.name ?? t("budget.withoutSubcategory")}
                </th>
                <td className={classes.amount}>{currencyFormatter.format(detail.amount)}</td>
              </tr>
            ))}
            {index === section.categories.length - 1 ? totalRow : null}
          </tbody>
        ))}
        {section.categories.length === 0 ? <tbody>{totalRow}</tbody> : null}
      </table>

      {section.unbudgetedNames.length > 0 ? (
        <p className={classes.unbudgeted}>
          {t("budget.export.unbudgeted")} {section.unbudgetedNames.join(", ")}
        </p>
      ) : null}
    </section>
  );
}
