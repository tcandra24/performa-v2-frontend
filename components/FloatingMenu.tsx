import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Menu aksi yang dirender lewat portal ke <body> dengan posisi `fixed`,
 * sehingga tidak terpotong oleh wadah ber-overflow (tabel/section).
 * Membuka ke bawah, atau ke atas bila tidak muat di layar.
 */
export function FloatingMenu({ anchor, onClose, children }: { anchor: HTMLElement | null; onClose: () => void; children: React.ReactNode }) {
  const menuRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!anchor || !menuRef.current) return;
    const place = () => {
      if (!menuRef.current) return;
      const a = anchor.getBoundingClientRect();
      const m = menuRef.current.getBoundingClientRect();
      const gap = 6;
      const margin = 8;
      // rata kanan dengan tombol, tetap berada di dalam layar
      const left = Math.min(Math.max(margin, a.right - m.width), window.innerWidth - m.width - margin);
      // buka ke bawah; jika tidak muat, buka ke atas
      let top = a.bottom + gap;
      if (top + m.height > window.innerHeight - margin) {
        top = Math.max(margin, a.top - m.height - gap);
      }
      setPos({ top, left });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [anchor]);

  useEffect(() => {
    const close = () => closeRef.current();
    const onMouseDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || anchor?.contains(t)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true); // scroll di elemen mana pun menutup menu
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
    };
  }, [anchor]);

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      style={{
        position: "fixed",
        top: pos?.top ?? 0,
        left: pos?.left ?? 0,
        visibility: pos ? "visible" : "hidden", // sembunyikan sampai posisi dihitung
      }}
      className="w-48 bg-surface border border-border rounded-lg shadow-xl z-60 py-1 text-left"
    >
      {children}
    </div>,
    document.body,
  );
}
