export type AppUser = {
  id: string;
  email: string | null;
  isAllowed: boolean;
};

export type ProviderApplication = {
  checkedAt: string;
  name: string;
  kid: string;
  environment: string;
  active: boolean;
  countries: string[];
  services: string[];
};

export type InstitutionAvailability = {
  name: string;
  country: string;
  logo?: string;
  beta?: boolean;
  maximumConsentValidity?: number;
};

export type AccountBalanceSummary = {
  balance_type: string;
  amount: string;
  currency: string;
  reference_date: string | null;
  fetched_at: string;
};

export type BankConnectionSummary = {
  id: string;
  status: string;
  consent_expires_at: string | null;
  linking_started_at?: string | null;
  account_review_available?: boolean;
  created_at: string;
  updated_at: string;
  institution: {
    name: string;
    country: string | null;
    logo_url: string | null;
  } | null;
  accounts: Array<{
    id: string;
    name: string;
    currency: string;
    iban_last4: string | null;
    account_type: string | null;
    status: string;
    latest_balance: AccountBalanceSummary | null;
  }>;
};

export type MonthlyTransactionSummary = {
  category_source?: "manual" | "rule" | null;
  category_rule_id?: string | null;
  category_rule_version?: number | null;
  category_rule_conflict?: boolean;
  id: string;
  institution_slug: "caixabank" | "ing" | "trade-republic" | "unknown";
  institution_name: string;
  institution_provider_id: string | null;
  account_id: string;
  account_name: string;
  account_iban_last4: string | null;
  booking_status: "booked" | "pending" | "information";
  booking_date: string | null;
  reporting_date: string | null;
  cashflow_type: "external" | "internal_transfer";
  amount: string;
  currency: string;
  description: string | null;
  merchant_name: string | null;
  counterparty_name: string | null;
  category: MonthlyTransactionCategory | null;
  labels: TransactionLabelSummary[];
  reconciliation?: TransactionReconciliationMembership | null;
};

export type TransactionReconciliationMembership = {
  id: string;
  differenceTreatment: import("./reconciliation").TransactionReconciliationDifferenceTreatment;
  requiresReview: boolean;
};

export type TransactionReconciliationAdjustment = {
  reconciliationId: string;
  reportingDate: string;
  amount: string;
  currency: string;
  category: MonthlyTransactionCategory;
  labels: TransactionLabelSummary[];
};

export type TransactionLabelSummary = {
  id: string;
  name: string;
};

export type MonthlyTransactionCategory = {
  id: string;
  name: string;
  slug: string;
  group: {
    id: string;
    name: string;
  };
};

export type TransactionCategorySummary = {
  id: string;
  name: string;
  slug: string;
};

export type TransactionCategoryGroupSummary = {
  id: string;
  name: string;
  slug: string;
  categories: TransactionCategorySummary[];
};

export type MonthlyTransactionRange = {
  from: string;
  to: string;
};

export type BankingDataSource = {
  listCategoryRuleHistory(
    userId: string,
    range: MonthlyTransactionRange
  ): Promise<{
    rows: import("./categoryRules").CategoryRuleTransaction[];
    truncated: boolean;
  }>;
  listCategoryRules(
    userId: string
  ): Promise<import("./categoryRules").CategoryRule[]>;
  listCategoryRuleAccounts(
    userId: string
  ): Promise<import("./categoryRules").CategoryRuleSettings["accounts"]>;
  listCategoryRuleConflicts(
    userId: string
  ): Promise<import("./categoryRules").CategoryRuleSettings["conflicts"]>;
  getLatestPortfolioSnapshot(
    userId: string
  ): Promise<import("./portfolio").PortfolioSnapshot | null>;
  listPortfolioHistory(
    userId: string
  ): Promise<import("./portfolio").PortfolioSnapshotSummary[]>;
  getPortfolioImportDraft(
    userId: string,
    draftId: string
  ): Promise<import("./portfolio").PortfolioImportDraft | null>;
  getPortfolioSnapshotForDate(
    userId: string,
    reportDate: string
  ): Promise<import("./portfolio").PortfolioSnapshotSummary | null>;
  getMonthlyReportData(
    userId: string,
    range: MonthlyTransactionRange
  ): Promise<import("./monthlyReport").MonthlyReportData>;
  getCurrentUser(): Promise<AppUser | null>;
  getProviderApplication(): Promise<ProviderApplication>;
  listAvailableInstitutions(): Promise<InstitutionAvailability[]>;
  listBankConnections(userId: string): Promise<BankConnectionSummary[]>;
  listBankConnectionHealth(
    userId: string
  ): Promise<
    import("./privateView/bankConnectionHealth").BankConnectionHealthRow[]
  >;
  getBankAccountReview(
    userId: string,
    bankConnectionId: string
  ): Promise<BankAccountReview | null>;
  listCompletedTransactionBackfillConnectionIds(
    userId: string
  ): Promise<string[]>;
  listMonthlyTransactions(
    userId: string,
    range: MonthlyTransactionRange
  ): Promise<MonthlyTransactionSummary[]>;
  listTransactionReconciliationAdjustments(
    userId: string,
    range: MonthlyTransactionRange
  ): Promise<TransactionReconciliationAdjustment[]>;
  listTransactionCategoryGroups(
    userId: string
  ): Promise<TransactionCategoryGroupSummary[]>;
  listTransactionLabels(userId: string): Promise<TransactionLabelSummary[]>;
};

export type BankAccountReview = {
  reviewId: string;
  institutionName: string;
  expiresAt: string;
  returnedAccounts: Array<{
    name: string;
    currency: string;
    ibanLast4: string | null;
  }>;
  storedAccounts: Array<{
    id: string;
    name: string;
    currency: string;
    ibanLast4: string | null;
  }>;
};

export const INITIAL_BANK_NAMES = [
  "CaixaBank",
  "ING",
  "Trade Republic"
] as const;
