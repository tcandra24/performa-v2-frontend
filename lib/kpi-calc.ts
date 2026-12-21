import type { AssessmentIndicatorScore, KpiIndicatorItem, KpiTemplate, OrgNode, ScoreRule } from './types';

export function formatIndoNumber(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return value.toFixed(decimals).replace('.', ',');
}

export function parseIndoDecimal(raw: string | undefined): number | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(/\s+/g, '').replace(',', '.');
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

export function formatRuleNumber(num: number): string {
  const rounded = Math.round(num * 1000) / 1000;
  return String(rounded).replace('.', ',');
}

export interface ScoreRulesValidationResult {
  valid: boolean;
  reason?: string;
  alertMessage?: string;
  conflictingRuleIds: string[];
  gapStart?: string;
}

export function validateScoreRules(item: KpiIndicatorItem): ScoreRulesValidationResult {
  const rules = item.scoreRules || [];
  if (rules.length === 0) {
    return {
      valid: false,
      reason: 'belum memiliki aturan skor',
      conflictingRuleIds: [],
    };
  }

  const isYesNo = item.unitType === 'yes_no' || item.kind === 'Ya/Tidak';
  if (isYesNo) {
    const seen = new Map<string, ScoreRule>();
    const conflicts = new Set<string>();
    let overlapAlert: string | undefined;

    for (const r of rules) {
      const val = r.value1.trim().toLowerCase();
      if (val !== 'ya' && val !== 'tidak') {
        return {
          valid: false,
          reason: 'aturan Ya/Tidak harus bernilai Ya atau Tidak',
          alertMessage: `Aturan level ${r.level} harus bernilai "Ya" atau "Tidak".`,
          conflictingRuleIds: [r.id],
        };
      }
      const existing = seen.get(val);
      if (existing) {
        conflicts.add(existing.id);
        conflicts.add(r.id);
        if (!overlapAlert) {
          overlapAlert = `Skor level ${existing.level} dan level ${r.level} memiliki nilai "${r.value1}" yang sama.`;
        }
      } else {
        seen.set(val, r);
      }
    }

    if (conflicts.size > 0) {
      return {
        valid: false,
        reason: 'aturan skor Ya/Tidak tumpang tindih',
        alertMessage: overlapAlert,
        conflictingRuleIds: Array.from(conflicts),
      };
    }

    if (!seen.has('ya') || !seen.has('tidak')) {
      return {
        valid: false,
        reason: 'aturan skor Ya/Tidak belum lengkap',
        alertMessage: 'Pastikan kedua nilai "Ya" dan "Tidak" sudah memiliki aturan skor.',
        conflictingRuleIds: [],
      };
    }

    return { valid: true, conflictingRuleIds: [] };
  }

  interface ParsedInterval {
    rule: ScoreRule;
    low: number;
    high: number;
    lowInc: boolean;
    highInc: boolean;
  }

  const intervals: ParsedInterval[] = [];
  for (const r of rules) {
    const v1 = parseIndoDecimal(r.value1);
    if (v1 === null) {
      return {
        valid: false,
        reason: `level ${r.level} belum memiliki nilai batas`,
        alertMessage: `Nilai 1 pada level ${r.level} harus berupa angka yang valid.`,
        conflictingRuleIds: [r.id],
      };
    }

    if (r.operator === 'antara') {
      const v2 = parseIndoDecimal(r.value2);
      if (v2 === null || v1 >= v2) {
        return {
          valid: false,
          reason: `rentang level ${r.level} tidak valid`,
          alertMessage: `Rentang "antara" pada level ${r.level} harus memiliki Nilai 2 lebih besar dari Nilai 1.`,
          conflictingRuleIds: [r.id],
        };
      }
      intervals.push({ rule: r, low: v1, high: v2, lowInc: true, highInc: true });
    } else if (r.operator === '<') {
      intervals.push({ rule: r, low: -Infinity, high: v1, lowInc: false, highInc: false });
    } else if (r.operator === '<=') {
      intervals.push({ rule: r, low: -Infinity, high: v1, lowInc: false, highInc: true });
    } else if (r.operator === '>') {
      intervals.push({ rule: r, low: v1, high: Infinity, lowInc: false, highInc: false });
    } else if (r.operator === '>=') {
      intervals.push({ rule: r, low: v1, high: Infinity, lowInc: true, highInc: false });
    } else {
      intervals.push({ rule: r, low: v1, high: v1, lowInc: true, highInc: true });
    }
  }

  // Check pairwise overlaps
  const conflicts = new Set<string>();
  let overlapAlert: string | undefined;
  for (let i = 0; i < intervals.length; i++) {
    for (let j = i + 1; j < intervals.length; j++) {
      const a = intervals[i];
      const b = intervals[j];
      const strictlyOverlaps = Math.max(a.low, b.low) < Math.min(a.high, b.high);
      const touchesAtBoundary =
        (a.high === b.low && a.highInc && b.lowInc) ||
        (b.high === a.low && b.highInc && a.lowInc);
      if (strictlyOverlaps || touchesAtBoundary) {
        conflicts.add(a.rule.id);
        conflicts.add(b.rule.id);
        if (!overlapAlert) {
          const [l1, l2] = [a.rule.level, b.rule.level].sort((x, y) => x - y);
          overlapAlert = `Skor level ${l1} dan level ${l2} memiliki rentang yang tumpang tindih.`;
        }
      }
    }
  }

  if (conflicts.size > 0) {
    return {
      valid: false,
      reason: 'rentang aturan skor tumpang tindih',
      alertMessage: overlapAlert,
      conflictingRuleIds: Array.from(conflicts),
    };
  }

  // Check continuous coverage on [0, +Infinity)
  const sorted = [...intervals].sort((a, b) => a.low - b.low || a.high - b.high);
  let cursor = 0;
  let cursorExclusive = false; // cursor point itself still needs coverage unless covered

  for (const iv of sorted) {
    if (iv.high < 0) continue;

    if (iv.low > cursor) {
      const diff = iv.low - cursor;
      if (diff > 0.002) {
        const gapVal = cursor === 0 ? '0' : formatRuleNumber(cursorExclusive ? cursor : cursor + 0.001);
        return {
          valid: false,
          reason: `ada nilai yang belum punya skor, mulai dari ${gapVal}`,
          alertMessage: `Ada nilai yang belum tercakup aturan skor, mulai dari ${gapVal}.`,
          conflictingRuleIds: [],
          gapStart: gapVal,
        };
      }
    } else if (iv.low === cursor && cursorExclusive && !iv.lowInc) {
      const gapVal = formatRuleNumber(cursor);
      return {
        valid: false,
        reason: `ada nilai yang belum punya skor, mulai dari ${gapVal}`,
        alertMessage: `Nilai ${gapVal} belum tercakup aturan skor.`,
        conflictingRuleIds: [],
        gapStart: gapVal,
      };
    }

    if (iv.high > cursor) {
      cursor = iv.high;
      cursorExclusive = !iv.highInc;
    } else if (iv.high === cursor && iv.highInc) {
      cursorExclusive = false;
    }
  }

  if (cursor < Infinity) {
    const gapVal = formatRuleNumber(cursorExclusive ? cursor : cursor + 0.001);
    return {
      valid: false,
      reason: `ada nilai yang belum punya skor, mulai dari ${gapVal}`,
      alertMessage: `Ada nilai yang belum tercakup aturan skor, mulai dari ${gapVal}.`,
      conflictingRuleIds: [],
      gapStart: gapVal,
    };
  }

  return { valid: true, conflictingRuleIds: [] };
}

export interface ReadinessCheckItem {
  id: string;
  passed: boolean;
  status?: 'passed' | 'pending' | 'failed';
  label: string;
}

export interface TemplateReadinessResult {
  ready: boolean;
  totalWeight: number;
  checks: ReadinessCheckItem[];
}

export function evaluateTemplateReadiness(template: KpiTemplate): TemplateReadinessResult {
  const totalWeight = template.items.reduce((sum, item) => sum + item.weight, 0);
  const weightOk = template.items.length > 0 && totalWeight === 100;
  const remaining = 100 - totalWeight;

  const checks: ReadinessCheckItem[] = [
    {
      id: 'weight',
      passed: weightOk,
      status: weightOk ? 'passed' : remaining > 0 ? 'pending' : 'failed',
      label: weightOk
        ? 'Total bobot 100'
        : template.items.length === 0
          ? 'Total bobot 0 / 100 (sisa 100)'
          : remaining > 0
            ? `Total bobot ${totalWeight} / 100 (sisa ${remaining})`
            : `Total bobot ${totalWeight} / 100 (melebihi ${Math.abs(remaining)})`,
    },
  ];

  if (template.items.length === 0) {
    checks.push({
      id: 'items-empty',
      passed: false,
      status: 'pending',
      label: 'Tambahkan minimal 1 butir indikator',
    });
    return { ready: false, totalWeight, checks };
  }

  const itemIssues: ReadinessCheckItem[] = [];
  template.items.forEach((item, idx) => {
    const res = validateScoreRules(item);
    if (!res.valid) {
      itemIssues.push({
        id: `item-${item.id}`,
        passed: false,
        status: 'failed',
        label: `Butir ${idx + 1}: ${res.reason || 'aturan skor belum valid'}`,
      });
    }
  });

  if (itemIssues.length === 0) {
    checks.push({
      id: 'rules-complete',
      passed: true,
      status: 'passed',
      label: 'Seluruh butir memiliki aturan skor lengkap',
    });
  } else {
    checks.push(...itemIssues);
  }

  return {
    ready: weightOk && itemIssues.length === 0,
    totalWeight,
    checks,
  };
}

export function calculateIndicatorMetrics(
  item: AssessmentIndicatorScore,
  realization: number | 'Ya' | 'Tidak' | null
): AssessmentIndicatorScore {
  if (realization === null || (typeof realization === 'number' && Number.isNaN(realization))) {
    return {
      ...item,
      realization: null,
      achievementPct: null,
      score: null,
      weightedValue: null,
    };
  }

  let achievementPct = 0;
  let score = 1;

  if (item.unitType === 'yes_no') {
    const isYes = realization === 'Ya';
    achievementPct = isYes ? 100 : 0;
    score = isYes ? 5 : 1;
  } else if (item.unitType === 'unit_inverse') {
    const targetNum = typeof item.target === 'number' ? item.target : 10;
    const realNum = Number(realization);
    if (realNum <= targetNum) {
      achievementPct = Math.round(100 + ((targetNum - realNum) / Math.max(targetNum, 1)) * 66.67);
    } else {
      achievementPct = Math.max(0, Math.round((targetNum / Math.max(realNum, 1)) * 100));
    }

    if (realNum <= targetNum * 0.2) score = 5;
    else if (realNum <= targetNum * 0.35) score = 4;
    else if (realNum <= targetNum * 0.7) score = 3;
    else if (realNum <= targetNum) score = 2;
    else score = 1;
  } else {
    const targetNum = typeof item.target === 'number' ? item.target : 100;
    const realNum = Number(realization);
    achievementPct = Math.max(0, Math.round((realNum / Math.max(targetNum, 1)) * 100));

    if (achievementPct >= 110) score = 5;
    else if (achievementPct >= 95) score = 4;
    else if (achievementPct >= 80) score = 3;
    else if (achievementPct >= 60) score = 2;
    else score = 1;
  }

  const weightedValue = Number(((item.weight / 100) * score).toFixed(2));

  return {
    ...item,
    realization,
    achievementPct,
    score,
    weightedValue,
  };
}

export function calculateAssessmentTotal(indicators: AssessmentIndicatorScore[]): number {
  const sum = indicators.reduce((acc, item) => acc + (item.weightedValue ?? 0), 0);
  return Number(sum.toFixed(1));
}

export function getScoreColorClass(score: number): string {
  if (score >= 4.5) return 'bg-score-5 text-on-surface';
  if (score >= 3.8) return 'bg-score-4 text-on-surface';
  if (score >= 3.0) return 'bg-score-3 text-on-surface';
  if (score >= 2.0) return 'bg-score-2 text-on-surface';
  return 'bg-score-1 text-on-primary';
}

export function getRoundedScoreLevel(score: number): 1 | 2 | 3 | 4 | 5 {
  if (score >= 4.5) return 5;
  if (score >= 3.75) return 4;
  if (score >= 2.8) return 3;
  if (score >= 1.8) return 2;
  return 1;
}

export function formatCurrentIndonesianDateTime(): string {
  const now = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const day = now.getDate();
  const month = months[now.getMonth()];
  const year = now.getFullYear();
  const hours = String(now.getHours()).padStart(2, '0');
  const mins = String(now.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year} ${hours}:${mins}`;
}

export function formatCurrentIndonesianDate(): string {
  const now = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${String(now.getDate()).padStart(2, '0')} ${months[now.getMonth()]} ${now.getFullYear()}`;
}

export function formatIsoDateToIndonesian(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${d} ${months[m - 1] ?? ''} ${y}`;
}

export function subtractOneDayIso(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function wouldCreateOrgCycle(
  nodes: OrgNode[],
  nodeId: string,
  candidateParentId: string | null
): boolean {
  if (!candidateParentId) return false;
  if (candidateParentId === nodeId) return true;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const visited = new Set<string>([nodeId]);
  let cursor: string | null = candidateParentId;
  while (cursor) {
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    cursor = byId.get(cursor)?.parentNodeId ?? null;
  }
  return false;
}
