import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const source = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getLatestPortfolioSnapshot: vi.fn(),
  listPortfolioHistory: vi.fn(),
  getProviderApplication: vi.fn(),
  listAvailableInstitutions: vi.fn(),
  listBankConnections: vi.fn(),
  listBankConnectionHealth: vi.fn(),
  listCompletedTransactionBackfillConnectionIds: vi.fn(),
  listMonthlyTransactions: vi.fn(),
  listTransactionCategoryGroups: vi.fn(),
  listTransactionLabels: vi.fn(),
  listCategoryRules: vi.fn(),
  listCategoryRuleAccounts: vi.fn(),
  listCategoryRuleConflicts: vi.fn(),
  listTransactionReconciliationAdjustments: vi.fn()
}));
vi.mock("@/lib/data/bankingDataSource", () => ({ bankingDataSource: source }));
import { getPrivateHomeView } from "./getPrivateHomeView";

beforeEach(() => {
  vi.resetAllMocks();
  source.getCurrentUser.mockResolvedValue({
    id: "owner",
    email: "owner@example.com",
    isAllowed: true
  });
  source.getLatestPortfolioSnapshot.mockResolvedValue(null);
  source.getProviderApplication.mockResolvedValue({ name: "App" });
  for (const [name, method] of Object.entries(source)) {
    if (name.startsWith("list")) method.mockResolvedValue([]);
  }
});

describe("active home tab", () => {
  it("loads owned labels and rule settings without transaction history", async () => {
    source.listTransactionLabels.mockResolvedValue([
      { id: "label", name: "Trip" }
    ]);
    const view = await getPrivateHomeView(undefined, "settings");
    expect(view).toMatchObject({
      kind: "ready",
      tab: "settings",
      settings: { error: null },
      labelSettings: { labels: [{ id: "label", name: "Trip" }], error: null }
    });
    expect(source.listTransactionLabels).toHaveBeenCalledWith("owner");
    expect(source.listMonthlyTransactions).not.toHaveBeenCalled();
    expect(source.listBankConnections).not.toHaveBeenCalled();
    expect(source.listBankConnectionHealth).toHaveBeenCalledWith("owner");
    expect(source.listPortfolioHistory).not.toHaveBeenCalled();
  });
  it("reports bank health failures without hiding other Settings sections", async () => {
    source.listBankConnectionHealth.mockRejectedValue(
      new Error("private health details")
    );
    const report = vi.fn();
    const view = await getPrivateHomeView(undefined, "settings", report);
    expect(view).toMatchObject({
      tab: "settings",
      settings: { error: null },
      labelSettings: { error: null },
      bankConnectionHealth: {
        rows: [],
        error: "No se pudo cargar el estado de las conexiones bancarias."
      }
    });
    expect(report).toHaveBeenCalledWith("data", "warning");
  });
  it("keeps rules available when label loading fails", async () => {
    source.listTransactionLabels.mockRejectedValue(
      new Error("private database detail")
    );
    const report = vi.fn();
    const view = await getPrivateHomeView(undefined, "settings", report);
    expect(view).toMatchObject({
      tab: "settings",
      settings: { error: null },
      labelSettings: {
        labels: [],
        error: "No se pudieron cargar las etiquetas."
      }
    });
    expect(report).toHaveBeenCalledWith("data", "warning");
  });
  it("keeps labels available when rule loading fails", async () => {
    source.listCategoryRules.mockRejectedValue(
      new Error("private database detail")
    );
    source.listTransactionLabels.mockResolvedValue([
      { id: "label", name: "Trip" }
    ]);
    const view = await getPrivateHomeView(undefined, "settings");
    expect(view).toMatchObject({
      tab: "settings",
      settings: {
        error: "No se pudieron cargar las reglas. Inténtalo de nuevo."
      },
      labelSettings: { labels: [{ id: "label", name: "Trip" }], error: null }
    });
  });
  it("loads only portfolio financial data in investments", async () => {
    const view = await getPrivateHomeView("2026-07", "investments");
    expect(view).toMatchObject({
      kind: "ready",
      tab: "investments",
      investments: { latest: null, points: [], error: null }
    });
    expect(source.getLatestPortfolioSnapshot).toHaveBeenCalledWith("owner");
    expect(source.listPortfolioHistory).toHaveBeenCalledWith("owner");
    expect(source.listMonthlyTransactions).not.toHaveBeenCalled();
    expect(source.listBankConnections).not.toHaveBeenCalled();
  });
  it("keeps imported investments on a disconnected Trade Republic card", async () => {
    source.getLatestPortfolioSnapshot.mockResolvedValue({
      investments: "3905.02",
      reportDate: "2026-10-10"
    });
    const view = await getPrivateHomeView(undefined, "dashboard");
    expect(
      view.kind === "ready" &&
        view.tab === "dashboard" &&
        view.bankCards.find((card) => card.slug === "trade-republic")
    ).toMatchObject({
      investmentBalance: { amount: "3905.02", reportDate: "2026-10-10" }
    });
  });

  it("reports session before any data and preparation only after reads finish", async () => {
    const report = vi.fn();
    let release!: (rows: []) => void;
    source.listMonthlyTransactions.mockImplementation(
      () =>
        new Promise<[]>((resolve) => {
          release = resolve;
        })
    );
    const view = getPrivateHomeView("2026-07", "dashboard", report);
    await vi.waitFor(() =>
      expect(report).toHaveBeenCalledWith("session", "completed")
    );
    expect(report).not.toHaveBeenCalledWith("data", expect.anything());
    expect(report).not.toHaveBeenCalledWith("prepared", expect.anything());
    release([]);
    await view;
    expect(report.mock.calls).toEqual([
      ["session", "completed"],
      ["data", "completed"],
      ["prepared", "completed"]
    ]);
    expect(source.listMonthlyTransactions).toHaveBeenCalledOnce();
  });
  it("reports failed reads as warnings while preparing available data", async () => {
    source.listMonthlyTransactions.mockRejectedValue(new Error("Read failed"));
    const report = vi.fn();
    const view = await getPrivateHomeView("2026-07", "dashboard", report);
    expect(view.kind).toBe("ready");
    expect(report.mock.calls).toEqual([
      ["session", "completed"],
      ["data", "warning"],
      ["prepared", "completed"]
    ]);
  });

  it("reads only the requested month and review catalogs for transactions", async () => {
    const view = await getPrivateHomeView("2026-07", "transactions");
    expect(view).toMatchObject({ kind: "ready", tab: "transactions" });
    expect(source.listMonthlyTransactions).toHaveBeenCalledExactlyOnceWith(
      "owner",
      { from: "2026-07-01", to: "2026-08-01" }
    );
    expect(
      source.listTransactionReconciliationAdjustments
    ).not.toHaveBeenCalled();
    expect(source.listBankConnections).not.toHaveBeenCalled();
    expect(source.listAvailableInstitutions).not.toHaveBeenCalled();
  });
  it("loads annual data only in evolution", async () => {
    await getPrivateHomeView("2026-07", "evolution");
    expect(source.listMonthlyTransactions).toHaveBeenCalledTimes(2);
    expect(
      source.listTransactionReconciliationAdjustments
    ).toHaveBeenCalledTimes(2);
    expect(source.listBankConnections).not.toHaveBeenCalled();
    expect(source.listTransactionCategoryGroups).not.toHaveBeenCalled();
  });
  it("loads bank cards and monthly cashflow in dashboard", async () => {
    await getPrivateHomeView("2026-07", "dashboard");
    expect(source.listMonthlyTransactions).toHaveBeenCalledTimes(1);
    expect(source.listBankConnections).toHaveBeenCalledOnce();
    expect(source.listAvailableInstitutions).toHaveBeenCalledOnce();
    expect(source.listTransactionLabels).not.toHaveBeenCalled();
  });
  it("does not read financial data before authorization", async () => {
    source.getCurrentUser.mockResolvedValue(null);
    expect(await getPrivateHomeView("2026-07", "transactions")).toEqual({
      kind: "unauthenticated"
    });
    source.getCurrentUser.mockResolvedValue({ isAllowed: false });
    expect(await getPrivateHomeView("2026-07", "transactions")).toEqual({
      kind: "forbidden"
    });
    expect(source.listMonthlyTransactions).not.toHaveBeenCalled();
    expect(source.getProviderApplication).not.toHaveBeenCalled();
  });
});
