"use client";

import { useEffect, useState } from "react";

/** Menunda perubahan nilai (mis. teks pencarian) agar tidak memanggil API di setiap ketukan. */
export function useDebounced<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}
