"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePerforma } from "@/context/PerformaContext";
import { NO_ASSESSMENTS, useAssessments, usePendingApprovals } from "@/hooks/use-assessments";
import type { AppNotification } from "@/lib/types";

const storageKey = (userId: string) => `performa_read_notifs:${userId}`;

/**
 * Backend belum punya endpoint notifikasi, jadi notifikasi disusun dari data yang ada:
 *  - penilaian yang menunggu persetujuan Anda (approver)
 *  - penilaian Anda yang dikembalikan untuk revisi (penilai)
 * Status "sudah dibaca" disimpan per pengguna di browser ini (localStorage).
 * Id memuat nomor revisi, sehingga penolakan/pengajuan baru muncul lagi sebagai notifikasi baru.
 */
export function useNotifications() {
  const { currentUser } = usePerforma();
  const userId = currentUser?.id;
  const enabled = !!userId;

  const pendingQ = usePendingApprovals({ enabled, poll: true });
  const rejectedQ = useAssessments({ status: "ditolak" }, { enabled });

  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!userId) return;
    try {
      const raw = localStorage.getItem(storageKey(userId));
      setReadIds(new Set(raw ? (JSON.parse(raw) as string[]) : []));
    } catch {
      setReadIds(new Set());
    }
  }, [userId]);

  const items = useMemo<Omit<AppNotification, "read">[]>(() => {
    const pending = (pendingQ.data ?? NO_ASSESSMENTS).map((a) => ({
      id: `pending:${a.id}:${a.revision ?? 0}`,
      title: "Penilaian menunggu persetujuan Anda",
      description: `${a.employee?.name ?? "Karyawan"} • ${a.periodLabel}${a.evaluatorName ? ` diajukan oleh ${a.evaluatorName}` : ""}`,
      time: a.updatedAt,
      assessmentId: a.id,
    }));

    const rejected = (rejectedQ.data ?? NO_ASSESSMENTS)
      .filter((a) => a.evaluatorId === userId)
      .map((a) => ({
        id: `rejected:${a.id}:${a.revision ?? 0}`,
        title: "Penilaian dikembalikan untuk revisi",
        description: `${a.employee?.name ?? "Karyawan"} • ${a.periodLabel} perlu diperbaiki lalu diajukan ulang.`,
        time: a.updatedAt,
        assessmentId: a.id,
      }));

    return [...pending, ...rejected];
  }, [pendingQ.data, rejectedQ.data, userId]);

  const notifications = useMemo<AppNotification[]>(() => items.map((n) => ({ ...n, read: readIds.has(n.id) })), [items, readIds]);
  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const markAllRead = useCallback(() => {
    if (!userId) return;
    const next = new Set(readIds);
    items.forEach((n) => next.add(n.id));
    setReadIds(next);
    try {
      // batasi ukuran agar localStorage tidak membengkak
      localStorage.setItem(storageKey(userId), JSON.stringify(Array.from(next).slice(-200)));
    } catch {
      /* abaikan galat penyimpanan */
    }
  }, [items, readIds, userId]);

  return { notifications, unreadCount, markAllRead };
}
