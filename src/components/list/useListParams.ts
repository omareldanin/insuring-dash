import { useSearchParams } from "react-router-dom";

export const PAGE_SIZES = [10, 20, 50];

/** List filters kept in the URL, so they survive opening a record and coming back. */
export function useListParams() {
  const [params, setParams] = useSearchParams();
  const positive = (key: string) => {
    const n = Number(params.get(key));
    return Number.isSafeInteger(n) && n > 0 ? n : undefined;
  };
  const page = positive("page") ?? 1;
  const size = PAGE_SIZES.includes(Number(params.get("size")))
    ? Number(params.get("size"))
    : 10;
  const search = params.get("search")?.slice(0, 100) || undefined;

  function change(updates: Record<string, string | number | undefined>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined || value === "") next.delete(key);
      else next.set(key, String(value));
    }
    if (!("page" in updates)) next.delete("page");
    setParams(next, { replace: true });
  }
  const reset = () => setParams({}, { replace: true });
  const hasFilters = [...params.keys()].some(
    (k) => !["page", "size"].includes(k),
  );

  return { params, page, size, search, change, reset, hasFilters, positive };
}
