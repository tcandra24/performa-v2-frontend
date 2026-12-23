import type { Metadata } from "next";
import { NotFoundView } from "@/components/NotFoundView";

export const metadata: Metadata = {
  title: "Performa — 404 Halaman Tidak Ditemukan",
  description: "Alamat yang Anda buka tidak ada atau sudah dipindahkan.",
};

export default function NotFound() {
  return <NotFoundView />;
}
