import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { type Account, type Phone } from "@/lib/catalog";
import {
  fetchAccounts,
  fetchProducts,
  rowToAccount,
  rowToPhone,
  type AccountRow,
  type ProductRow,
} from "@/lib/db";
import {
  DEFAULT_PAYMENT_SETTINGS,
  fetchPaymentSettings,
  type PaymentSettings,
} from "@/lib/settings";

export type CatalogSource = "loading" | "db" | "erro";

type CatalogValue = {
  phones: Phone[];
  accounts: Account[];
  featured: Account[];
  productRows: ProductRow[] | null;
  accountRows: AccountRow[] | null;
  productsSource: CatalogSource;
  accountsSource: CatalogSource;
  ready: boolean;
  /** Números de pagamento M-Pesa / e-Mola configurados no painel admin. */
  payment: PaymentSettings;
  refetch: () => void;
};

const CatalogContext = createContext<CatalogValue | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [nonce, setNonce] = useState(0);
  const [rows, setRows] = useState<{
    products: ProductRow[] | null;
    accounts: AccountRow[] | null;
  } | null>(null);
  const [payment, setPayment] = useState<PaymentSettings | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([fetchProducts(true), fetchAccounts(true)]).then(([products, accounts]) => {
      if (!alive) return;
      setRows({ products, accounts });
    });
    return () => {
      alive = false;
    };
  }, [nonce]);

  useEffect(() => {
    let alive = true;
    void fetchPaymentSettings().then((value) => {
      if (alive) setPayment(value);
    });
    return () => {
      alive = false;
    };
  }, [nonce]);

  const refetch = useCallback(() => setNonce((value) => value + 1), []);

  const value = useMemo<CatalogValue>(() => {
    const productsSource: CatalogSource =
      rows === null ? "loading" : rows.products === null ? "erro" : "db";
    const accountsSource: CatalogSource =
      rows === null ? "loading" : rows.accounts === null ? "erro" : "db";

    const productRows = rows?.products ?? null;
    const accountRows = rows?.accounts ?? null;

    const phones = productRows === null ? [] : productRows.map(rowToPhone);
    const accounts = accountRows === null ? [] : accountRows.map(rowToAccount);
    const featured =
      accountRows === null
        ? []
        : accountRows
            .filter((row) => row.featured)
            .slice(0, 3)
            .map(rowToAccount);

    return {
      phones,
      accounts,
      featured,
      productRows,
      accountRows,
      productsSource,
      accountsSource,
      ready: rows !== null,
      payment: payment ?? DEFAULT_PAYMENT_SETTINGS,
      refetch,
    };
  }, [rows, payment, refetch]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogValue {
  const context = useContext(CatalogContext);
  if (!context) throw new Error("useCatalog precisa estar dentro de <CatalogProvider>");
  return context;
}
