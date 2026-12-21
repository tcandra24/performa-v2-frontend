import type { QueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";

/** Bersihkan seluruh data sesi di cache. Dipakai saat logout dan saat 401. */
export function resetSession(qc: QueryClient) {
  qc.cancelQueries();
  qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" });
  qc.setQueryData(qk.me, null); // null = "sudah dicek, belum login"
}
