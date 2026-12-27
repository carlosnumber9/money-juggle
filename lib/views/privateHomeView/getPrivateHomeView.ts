import "server-only";
import { getCategoryRuleSettings } from "../categoryRuleSettings";

import type {
  InitialLoadReporter,
  BankingDataSource,
  BankConnectionHealthView,
  PrivateHomeView,
  ProviderStatusView
} from "@/definitions";
import { bankingDataSource } from "@/lib/data/bankingDataSource";
import { getDefaultExportMonth } from "@/lib/reports/monthlyExport/period";
import {
  getCurrentYearTransactionRange,
  getSelectedTransactionMonth
} from "@/lib/domain/transactionRanges";

import { getTransactionMonthView } from "../transactionMonthView";

import { buildBankCards } from "./buildBankCards";
import { loadLatestPortfolio, loadInvestmentsView } from "./investments";
import { loadConnections } from "./loadConnections";
import {
  loadCompletedTransactionBackfillConnectionIds,
  loadInstitutions,
  loadMonthlyTransactions,
  loadTransactionLabels,
  loadProviderStatus,
  loadTransactionReconciliationAdjustments
} from "./loaders";
import { buildAnnualLabelExpensesSummary } from "./annualLabelExpenses";
import { buildMonthlyCashflowSummary } from "./monthlyCashflow";
import { buildMonthlyCategoryExpensesSummary } from "./monthlyCategoryExpenses";
import { buildMonthlyEvolutionSummary } from "./monthlyEvolution";
import {
  buildTransactionBackfillView,
  getDashboardSyncEnabled
} from "./transactionBackfill";

export async function getPrivateHomeView(
  requestedMonth?: string,
  tab: import("@/definitions").HomeTab = "dashboard",
  report?: InitialLoadReporter
): Promise<PrivateHomeView> {
  const dataSource = bankingDataSource;
  const user = await dataSource.getCurrentUser();
  if (!user) return { kind: "unauthenticated" };
  if (!user.isAllowed) return { kind: "forbidden" };

  report?.("session", "completed");

  const selectedMonth = getSelectedTransactionMonth(requestedMonth);
  const providerPromise =
    loadProviderStatus(dataSource).then(getProviderStatus);
  const common = {
    kind: "ready" as const,
    user: { id: user.id, email: user.email },
    selectedMonth
  };
  if (tab === "settings") {
    const [settings, labels, providerStatus, bankConnectionHealth] =
      await Promise.all([
        getCategoryRuleSettings(user.id, dataSource),
        loadTransactionLabels(dataSource, user.id),
        providerPromise,
        loadBankConnectionHealth(dataSource, user.id)
      ]);
    report?.(
      "data",
      settings.error || !labels.ok || bankConnectionHealth.error
        ? "warning"
        : "completed"
    );
    report?.("prepared", "completed");
    return {
      ...common,
      tab,
      providerStatus,
      settings,
      bankConnectionHealth,
      labelSettings: {
        labels: labels.ok ? labels.value : [],
        error: labels.ok ? null : labels.reason
      }
    };
  }
  if (tab === "transactions") {
    const [monthlyTransactions, providerStatus] = await Promise.all([
      getTransactionMonthView(user.id, requestedMonth, dataSource),
      providerPromise
    ]);
    report?.(
      "data",
      monthlyTransactions.error || providerStatus.status !== "success"
        ? "warning"
        : "completed"
    );
    report?.("prepared", "completed");
    return { ...common, tab, providerStatus, monthlyTransactions };
  }

  if (tab === "investments") {
    const [investments, providerStatus] = await Promise.all([
      loadInvestmentsView(dataSource, user.id),
      providerPromise
    ]);
    report?.(
      "data",
      investments.error || providerStatus.status !== "success"
        ? "warning"
        : "completed"
    );
    report?.("prepared", "completed");
    return { ...common, tab, providerStatus, investments };
  }

  const transactionsPromise = loadMonthlyTransactions(
    dataSource,
    user.id,
    selectedMonth.range
  );
  const adjustmentsPromise = loadTransactionReconciliationAdjustments(
    dataSource,
    user.id,
    selectedMonth.range
  );
  if (tab === "dashboard") {
    const [
      transactions,
      adjustments,
      connectionsResult,
      completedConnectionIdsResult,
      providerStatus,
      portfolio
    ] = await Promise.all([
      transactionsPromise,
      adjustmentsPromise,
      loadConnections(dataSource, user.id),
      loadCompletedTransactionBackfillConnectionIds(dataSource, user.id),
      providerPromise,
      loadLatestPortfolio(dataSource, user.id)
    ]);
    const institutionsResult =
      providerStatus.status === "success"
        ? await loadInstitutions(dataSource)
        : undefined;
    report?.(
      "data",
      !transactions.ok ||
        !adjustments.ok ||
        !connectionsResult.ok ||
        !completedConnectionIdsResult.ok ||
        providerStatus.status !== "success" ||
        !institutionsResult?.ok ||
        portfolio.error
        ? "warning"
        : "completed"
    );
    const view: PrivateHomeView = {
      ...common,
      tab,
      providerStatus,
      bankCards: buildBankCards({
        connectionsResult,
        institutionsResult,
        providerStatus
      }).map((card) =>
        card.slug === "trade-republic"
          ? {
              ...card,
              investmentBalance: portfolio.latest
                ? {
                    amount: portfolio.latest.investments,
                    reportDate: portfolio.latest.reportDate
                  }
                : null,
              investmentError: portfolio.error
            }
          : card
      ),
      dashboardSyncEnabled: getDashboardSyncEnabled({
        connectionsResult,
        providerStatus
      }),
      transactionBackfill: buildTransactionBackfillView({
        connectionsResult,
        completedConnectionIdsResult,
        providerStatus
      }),
      monthlyExportPeriod: {
        defaultMonth: getDefaultExportMonth(),
        currentMonth: getSelectedTransactionMonth().value
      },
      monthlyCashflow: buildMonthlyCashflowSummary({
        transactions: transactions.ok ? transactions.value : [],
        adjustments: adjustments.ok ? adjustments.value : []
      }),
      monthlyCashflowError: transactions.ok
        ? adjustments.ok
          ? null
          : adjustments.reason
        : transactions.reason
    };
    report?.("prepared", "completed");
    return view;
  }

  const yearlyRange = getCurrentYearTransactionRange();
  const year = Number(yearlyRange.from.slice(0, 4));
  const [
    transactions,
    adjustments,
    yearlyTransactions,
    yearlyAdjustments,
    providerStatus
  ] = await Promise.all([
    transactionsPromise,
    adjustmentsPromise,
    loadMonthlyTransactions(dataSource, user.id, yearlyRange),
    loadTransactionReconciliationAdjustments(dataSource, user.id, yearlyRange),
    providerPromise
  ]);
  report?.(
    "data",
    !transactions.ok ||
      !adjustments.ok ||
      !yearlyTransactions.ok ||
      !yearlyAdjustments.ok ||
      providerStatus.status !== "success"
      ? "warning"
      : "completed"
  );
  const view: PrivateHomeView = {
    ...common,
    tab,
    providerStatus,
    monthlyEvolution: {
      summary: buildMonthlyEvolutionSummary({
        transactions: yearlyTransactions.ok ? yearlyTransactions.value : [],
        adjustments: yearlyAdjustments.ok ? yearlyAdjustments.value : [],
        year
      }),
      error: yearlyTransactions.ok
        ? yearlyAdjustments.ok
          ? null
          : yearlyAdjustments.reason
        : yearlyTransactions.reason,
      categoryExpenses: buildMonthlyCategoryExpensesSummary({
        transactions: transactions.ok ? transactions.value : [],
        adjustments: adjustments.ok ? adjustments.value : [],
        periodStart: selectedMonth.range.from
      }),
      categoryExpensesError: transactions.ok
        ? adjustments.ok
          ? null
          : adjustments.reason
        : transactions.reason,
      labelExpenses: buildAnnualLabelExpensesSummary({
        transactions: yearlyTransactions.ok ? yearlyTransactions.value : [],
        adjustments: yearlyAdjustments.ok ? yearlyAdjustments.value : [],
        year
      }),
      labelExpensesError: yearlyTransactions.ok
        ? yearlyAdjustments.ok
          ? null
          : yearlyAdjustments.reason
        : yearlyTransactions.reason
    }
  };
  report?.("prepared", "completed");
  return view;
}

async function loadBankConnectionHealth(
  dataSource: BankingDataSource,
  userId: string
): Promise<BankConnectionHealthView> {
  try {
    return {
      rows: await dataSource.listBankConnectionHealth(userId),
      error: null
    };
  } catch {
    return {
      rows: [],
      error: "No se pudo cargar el estado de las conexiones bancarias."
    };
  }
}

function getProviderStatus(
  result: Awaited<ReturnType<typeof loadProviderStatus>>
): ProviderStatusView {
  return result.ok ? result.value : { status: "error", reason: result.reason };
}
