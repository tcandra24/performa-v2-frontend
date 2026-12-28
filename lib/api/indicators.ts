import type { ApiMaster } from "@/lib/api/master";
import type { IndicatorDirection, IndicatorKind, IndicatorScoreSource, KpiIndicatorItem, KpiTemplate, ScoreColorToken, ScoreRule } from "@/lib/types";

// ---------- Bentuk respons backend ----------
export interface ApiScore {
  id: string;
  score_level: number;
  operator: "=" | ">=" | "<=" | ">" | "<" | "between";
  value_1: number;
  value_2: number | null;
  color: string | null;
}

export interface ApiDetail {
  id: string;
  indicator_id: string;
  name: string | null;
  unit_id: string;
  unit?: ApiMaster;
  description: string | null;
  formula: string | null;
  target: number;
  weight: number;
  rule: "percent" | "boolean" | "general";
  direction: "higher_better" | "lower_better";
  score_basis: "achievement" | "value";
  scores?: ApiScore[];
}

export interface ApiIndicator {
  id: string;
  name: string;
  company_id: string;
  branch_id: string;
  department_id: string;
  position_id: string;
  replaces_indicator_id: string | null;
  is_lock: boolean;
  is_active: boolean;
  /** hanya dikirim pada daftar dengan latest=1 */
  version?: number;
  company?: ApiMaster;
  branch?: ApiMaster;
  department?: ApiMaster;
  position?: ApiMaster;
  details_count?: number;
  total_weight?: number;
  details?: ApiDetail[];
}

// ---------- Daftar indikator -> KpiTemplate ----------
/**
 * Backend menyimpan versi sebagai rantai `replaces_indicator_id`.
 * Frontend memakai versionGroupId (akar rantai) dan nomor versi (kedalaman + 1).
 * Induk yang sudah terhapus memutus rantai: indikator itu dianggap v1.
 */
export function buildTemplates(list: ApiIndicator[]): KpiTemplate[] {
  const byId = new Map(list.map((i) => [i.id, i]));

  const chainOf = (start: ApiIndicator) => {
    let depth = 0;
    let cur = start;
    const seen = new Set<string>([start.id]); // jaga-jaga siklus
    while (cur.replaces_indicator_id) {
      const parent = byId.get(cur.replaces_indicator_id);
      if (!parent || seen.has(parent.id)) break;
      seen.add(parent.id);
      cur = parent;
      depth++;
    }
    return { depth, rootId: cur.id };
  };

  return list.map((i) => {
    const { depth, rootId } = chainOf(i);
    return {
      id: i.id,
      name: i.name,
      companyId: i.company_id,
      companyName: i.company?.name,
      areaId: i.branch_id,
      areaName: i.branch?.name,
      departmentId: i.department_id,
      departmentName: i.department?.name ?? "",
      positionId: i.position_id,
      positionName: i.position?.level || i.position?.name || "",
      status: i.is_active ? "aktif" : "nonaktif",
      locked: i.is_lock,
      version: depth + 1,
      replacesVersion: depth > 0 ? depth : undefined,
      versionGroupId: rootId,
      items: [],
      itemCount: i.details_count ?? 0,
      totalWeight: Number(i.total_weight ?? 0),
    };
  });
}

// ---------- Butir & aturan skor: backend <-> frontend ----------
const KIND_OF_RULE: Record<ApiDetail["rule"], IndicatorKind> = {
  percent: "Persen",
  general: "Umum",
  boolean: "Ya/Tidak",
};
const RULE_OF_KIND: Record<IndicatorKind, ApiDetail["rule"]> = {
  Persen: "percent",
  Umum: "general",
  "Ya/Tidak": "boolean",
};
const DIRECTION_OF_API: Record<ApiDetail["direction"], IndicatorDirection> = {
  higher_better: "Makin tinggi makin baik",
  lower_better: "Makin rendah makin baik",
};
const API_OF_DIRECTION: Record<IndicatorDirection, ApiDetail["direction"]> = {
  "Makin tinggi makin baik": "higher_better",
  "Makin rendah makin baik": "lower_better",
};
const BASIS_OF_API: Record<ApiDetail["score_basis"], IndicatorScoreSource> = {
  achievement: "Pencapaian",
  value: "Nilai langsung",
};
const API_OF_BASIS: Record<IndicatorScoreSource, ApiDetail["score_basis"]> = {
  Pencapaian: "achievement",
  "Nilai langsung": "value",
};

/** Satu baris aturan skor. Butir Ya/Tidak: backend menyimpan 1/0, frontend memakai 'Ya'/'Tidak'. */
export function mapScore(s: ApiScore, yesNo: boolean): ScoreRule {
  const level = Math.min(5, Math.max(1, Math.round(Number(s.score_level)))) as ScoreRule["level"];
  const text = (n: number) => (yesNo ? (Number(n) === 1 ? "Ya" : "Tidak") : String(Number(n)));
  return {
    id: s.id,
    level,
    operator: s.operator === "between" ? "antara" : s.operator,
    value1: text(s.value_1),
    value2: s.value_2 == null ? undefined : text(s.value_2),
    color: (s.color && /^score-[1-5]$/.test(s.color) ? s.color : `score-${level}`) as ScoreColorToken,
  };
}

export function mapDetail(d: ApiDetail): KpiIndicatorItem {
  const kind = KIND_OF_RULE[d.rule];
  const direction = DIRECTION_OF_API[d.direction];
  const yesNo = d.rule === "boolean";
  // unitType diturunkan dari kind & arah (sama seperti logika penilaian di frontend)
  const unitType = yesNo ? "yes_no" : d.direction === "lower_better" ? "unit_inverse" : d.rule === "percent" ? "percent" : "unit_direct";

  return {
    id: d.id,
    name: d.name ?? d.description ?? "(tanpa nama)",
    description: d.description ?? "",
    formulaNote: d.formula ?? undefined,
    unitName: d.unit?.name ?? "",
    unitType,
    target: yesNo ? "Ya" : Number(d.target),
    weight: Number(d.weight),
    kind,
    direction,
    scoreSource: BASIS_OF_API[d.score_basis],
    scoreRules: (d.scores ?? []).map((s) => mapScore(s, yesNo)),
  };
}

export interface DetailInput {
  name: string;
  description: string;
  unitId: string;
  target: number;
  weight: number;
  kind: IndicatorKind;
  direction: IndicatorDirection;
  scoreSource: IndicatorScoreSource;
}

/** Body POST/PATCH butir. Ya/Tidak: target 1 dan basis 'value' (aturan backend untuk rule boolean). */
export function toDetailBody(i: DetailInput) {
  const yesNo = i.kind === "Ya/Tidak";
  return {
    name: i.name.trim(),
    unit_id: i.unitId,
    description: i.description.trim() || null,
    target: yesNo ? 1 : i.target,
    weight: i.weight,
    rule: RULE_OF_KIND[i.kind],
    direction: API_OF_DIRECTION[i.direction],
    score_basis: yesNo ? "value" : API_OF_BASIS[i.scoreSource],
  };
}

export type ScoresBody = { ok: true; scores: Record<string, unknown>[] } | { ok: false; error: string };

/** Body PUT aturan skor; menolak nilai non-angka sebelum dikirim ke backend. */
export function toScoresBody(rules: ScoreRule[], yesNo: boolean): ScoresBody {
  if (rules.length === 0) return { ok: false, error: "Tambahkan minimal satu aturan skor." };

  const num = (v: string): number => {
    const t = v.trim().toLowerCase();
    if (t === "") return NaN;
    if (yesNo) return t === "ya" ? 1 : t === "tidak" ? 0 : NaN;
    return Number(t);
  };

  const scores: Record<string, unknown>[] = [];
  for (const r of rules) {
    const v1 = num(r.value1);
    const v2 = r.operator === "antara" && r.value2 != null && r.value2 !== "" ? num(r.value2) : null;
    if (Number.isNaN(v1) || (v2 !== null && Number.isNaN(v2))) {
      return { ok: false, error: `Nilai pada aturan level ${r.level} tidak valid.` };
    }
    scores.push({
      score_level: r.level,
      operator: r.operator === "antara" ? "between" : r.operator,
      value_1: v1,
      value_2: v2,
      color: r.color,
    });
  }
  return { ok: true, scores };
}
