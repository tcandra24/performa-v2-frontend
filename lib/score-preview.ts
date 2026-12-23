import type { AssessmentIndicatorScore, ScoreRule } from "@/lib/types";

/**
 * Pratinjau nilai saat mengetik. Rumusnya SAMA dengan server (ScoreCalculator.php):
 *  - basis "achievement": higher_better  -> nilai / target * 100
 *                         lower_better   -> (2 * target - nilai) / target * 100  (minimal 0)
 *  - basis "value": aturan dicocokkan langsung dengan nilai
 *  - skor = level aturan pertama yang cocok (urut level), tertimbang = level * bobot / 100
 * Hasil resmi tetap dari server setelah disimpan.
 */
const round3 = (n: number) => Math.round(n * 1000) / 1000;

const toNum = (v: string | undefined, yesNo: boolean): number => {
  const t = (v ?? "").trim().toLowerCase();
  if (t === "") return NaN;
  if (yesNo) return t === "ya" ? 1 : t === "tidak" ? 0 : NaN;
  return Number(t);
};

export function ruleMatches(rule: ScoreRule, input: number, yesNo: boolean): boolean {
  const v1 = toNum(rule.value1, yesNo);
  if (Number.isNaN(v1)) return false;
  switch (rule.operator) {
    case "=":
      return Math.abs(input - v1) < 0.0005; // toleransi sama dengan server
    case ">=":
      return input >= v1;
    case "<=":
      return input <= v1;
    case ">":
      return input > v1;
    case "<":
      return input < v1;
    case "antara": {
      const v2 = toNum(rule.value2, yesNo);
      return !Number.isNaN(v2) && input >= v1 && input <= v2;
    }
    default:
      return false;
  }
}

export function previewAchievement(direction: "higher_better" | "lower_better", value: number, target: number): number | null {
  if (!(target > 0)) return null; // server menolak target <= 0
  const raw = direction === "higher_better" ? (value / target) * 100 : ((2 * target - value) / target) * 100;
  return Math.max(0, round3(raw));
}

export function previewIndicator(item: AssessmentIndicatorScore, realization: number | "Ya" | "Tidak" | null): AssessmentIndicatorScore {
  if (realization === null || (typeof realization === "number" && Number.isNaN(realization))) {
    return { ...item, realization: null, achievementPct: null, score: null, weightedValue: null };
  }

  const yesNo = item.unitType === "yes_no";
  const value = yesNo ? (realization === "Ya" ? 1 : 0) : Number(realization);
  const target = typeof item.target === "number" ? item.target : 1;

  let achievement: number | null = null;
  let input = value;
  if (!yesNo && item.scoreBasis !== "value") {
    achievement = previewAchievement(item.direction ?? "higher_better", value, target);
    if (achievement === null) {
      return { ...item, realization, achievementPct: null, score: null, weightedValue: null };
    }
    input = achievement;
  }
  input = round3(input);

  const rules = [...(item.scoreRules ?? [])].sort((a, b) => a.level - b.level);
  const hit = rules.find((r) => ruleMatches(r, input, yesNo));

  return {
    ...item,
    realization,
    achievementPct: achievement === null ? null : Math.round(achievement * 100) / 100,
    score: hit ? hit.level : null,
    weightedValue: hit ? round3((hit.level * item.weight) / 100) : null,
  };
}

/** Total tertimbang (server menjumlah weighted_score lalu membulatkan 3 desimal). */
export function previewTotal(indicators: AssessmentIndicatorScore[]): number {
  return round3(indicators.reduce((sum, i) => sum + (i.weightedValue ?? 0), 0));
}

/** Nilai yang dikirim ke server: Ya/Tidak -> 1/0, kosong -> null (menghapus nilai). */
export function toServerValue(realization: AssessmentIndicatorScore["realization"]): number | null {
  if (realization === null) return null;
  if (realization === "Ya") return 1;
  if (realization === "Tidak") return 0;
  return Number.isNaN(realization) ? null : realization;
}
