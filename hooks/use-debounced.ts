"use client";

import { useEffect, useState } from "react";

/** Tunda perubahan nilai (mis. ketikan pencarian) agar tidak memanggil API di setiap huruf. */
export function useDebounced<T>(value: T, delay = 400): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
