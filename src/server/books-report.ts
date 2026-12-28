/** What the Reports page shows from the company's accounts package (Xero or QuickBooks). Amounts in pence. */
export type BooksReport = {
  organisation: string;
  from: string;
  to: string;
  bank: { account: string; balance: number }[];
  pnl: { income: number; netProfit: number };
  owed: { total: number; overdue: number; count: number };
  jobs: { option: string; income: number; costs: number; profit: number }[] | null;
};
