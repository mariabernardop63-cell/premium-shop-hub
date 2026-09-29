import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  accounts as localAccounts,
  phones as localPhones,
  type Account,
  type Phone,
} from "@/lib/catalog";
import {
  fetchAccounts,
  fetchProducts,
  rowToAccount,
  rowToPhone,
  type AccountRow,
  type ProductRow,
} from "@/lib/db";

export type CatalogSource = "loading" | "db" | "local";

type CatalogValue = {
  phones: Phone[];
  accounts: Account[];
  featured: Account[];
  productRows: ProductRow[] | null;
  accountRows: AccountRow[] | null;
  productsSource: CatalogSource;
  accountsSource: CatalogSource;
  ready: boolean;
  refetch: () => void;
};

const CatalogContext = createContext<CatalogValue | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [nonce, setNonce] = useState(0);
  const [rows, setRows] = useState<{
    products: ProductRow[] | null;
    accounts: AccountRow[] | null;
  } | null>(null);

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

  const refetch = useCallback(() => setNonce((value) => value + 1), []);

  const value = useMemo<CatalogValue>(() => {
    const productsSource: CatalogSource =
      rows === null ? "loading" : rows.products === null ? "local" : "db";
    const accountsSource: CatalogSource =
      rows === null ? "loading" : rows.accounts === null ? "local" : "db";

    const productRows = rows?.products ?? null;
    const accountRows = rows?.accounts ?? null;

    const phones = productRows === null ? localPhones : productRows.map(rowToPhone);
    const accounts = accountRows === null ? localAccounts : accountRows.map(rowToAccount);
    const featured =
      accountRows === null
        ? localAccounts.slice(0, 3)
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
      refetch,
    };
  }, [rows, refetch]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogValue {
  const context = useContext(CatalogContext);
  if (!context) throw new Error("useCatalog precisa estar dentro de <CatalogProvider>");
  return context;
}
