import { jsPDF } from 'jspdf';
import type { Assessment, Employee } from './types';
import { formatIndoNumber } from './kpi-calc';

export function downloadAssessmentPdf(assessment: Assessment, employee: Employee) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 20;

  // Header band
  doc.setFillColor(79, 70, 229);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('PERFORMA — LAPORAN PENILAIAN KPI RESMI', 14, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Periode: ${assessment.periodLabel}   |   Status: Disetujui`, 14, 21);

  y = 38;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(employee.name, 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`${employee.positionName} • ${employee.departmentName} • ${employee.areaName}`, 14, y + 6);
  doc.text(`NIK: ${employee.nik}   |   Penilai: ${assessment.evaluatorName}`, 14, y + 12);

  // Total Score Box
  doc.setFillColor(238, 242, 255);
  doc.roundedRect(pageWidth - 54, y - 4, 40, 20, 2, 2, 'F');
  doc.setTextColor(55, 48, 163);
  doc.setFontSize(8.5);
  doc.text('TOTAL NILAI KPI', pageWidth - 34, y + 2, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(formatIndoNumber(assessment.totalScore, 1), pageWidth - 34, y + 12, { align: 'center' });

  y += 24;
  doc.setDrawColor(226, 232, 240);
  doc.line(14, y, pageWidth - 14, y);
  y += 8;

  // Table header
  doc.setFillColor(248, 250, 252);
  doc.rect(14, y, pageWidth - 28, 9, 'F');
  doc.setTextColor(98, 113, 136);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('No', 16, y + 6);
  doc.text('Indikator', 25, y + 6);
  doc.text('Satuan', 88, y + 6);
  doc.text('Target', 115, y + 6, { align: 'right' });
  doc.text('Bobot', 132, y + 6, { align: 'right' });
  doc.text('Realisasi', 154, y + 6, { align: 'right' });
  doc.text('Skor', 171, y + 6, { align: 'center' });
  doc.text('Nilai', pageWidth - 16, y + 6, { align: 'right' });
  y += 11;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);

  assessment.indicators.forEach((ind, idx) => {
    doc.text(String(idx + 1), 16, y + 5);
    doc.setFont('helvetica', 'bold');
    doc.text(ind.name, 25, y + 5);
    doc.setFont('helvetica', 'normal');
    doc.text(ind.unitName, 88, y + 5);
    doc.text(String(ind.target), 115, y + 5, { align: 'right' });
    doc.text(`${ind.weight}%`, 132, y + 5, { align: 'right' });
    doc.text(ind.realization !== null ? String(ind.realization) : '—', 154, y + 5, { align: 'right' });
    doc.text(ind.score !== null ? String(ind.score) : '—', 171, y + 5, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(formatIndoNumber(ind.weightedValue, 1), pageWidth - 16, y + 5, { align: 'right' });
    doc.setFont('helvetica', 'normal');

    doc.setDrawColor(241, 245, 249);
    doc.line(14, y + 8.5, pageWidth - 14, y + 8.5);
    y += 10.5;
  });

  // Total row
  doc.setFillColor(248, 250, 252);
  doc.rect(14, y, pageWidth - 28, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.text('Total Nilai KPI', 25, y + 6);
  doc.text('100%', 132, y + 6, { align: 'right' });
  doc.setTextColor(18, 136, 62);
  doc.text(formatIndoNumber(assessment.totalScore, 1), pageWidth - 16, y + 6, { align: 'right' });

  y += 18;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Catatan Penilai', 14, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const noteLines = doc.splitTextToSize(assessment.evaluatorNote || 'Tidak ada catatan tambahan.', pageWidth - 28);
  doc.text(noteLines, 14, y);
  y += noteLines.length * 5 + 8;

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Riwayat Persetujuan Berjenjang', 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  assessment.approvalFlow.forEach((step) => {
    const statusLabel =
      step.status === 'disetujui'
        ? 'Disetujui'
        : step.status === 'ditolak'
          ? 'Ditolak'
          : step.status === 'menunggu'
            ? 'Menunggu'
            : 'Belum giliran';
    doc.setTextColor(15, 23, 42);
    doc.text(`Level ${step.level} • ${step.approverName}`, 14, y);
    doc.setTextColor(18, 136, 62);
    doc.text(statusLabel, 82, y);
    doc.setTextColor(98, 113, 136);
    doc.text(step.timestamp || '-', 120, y);
    y += 5.5;
    if (step.note) {
      doc.setFontSize(8.5);
      doc.text(`Catatan: "${step.note}"`, 18, y);
      doc.setFontSize(9);
      y += 5;
    }
  });

  const safeName = employee.name.replace(/\s+/g, '_');
  const safePeriod = assessment.periodLabel.replace(/\s+/g, '_');
  doc.save(`Laporan_KPI_${safeName}_${safePeriod}.pdf`);
}
