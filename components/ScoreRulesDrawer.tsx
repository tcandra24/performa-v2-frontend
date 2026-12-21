'use client';

import React, { useMemo, useState } from 'react';
import { AlertCircle, Plus, Sparkles, Trash2 } from 'lucide-react';
import { RightDrawer } from '@/components/RightDrawer';
import { validateScoreRules } from '@/lib/kpi-calc';
import type {
  KpiIndicatorItem,
  ScoreColorToken,
  ScoreOperator,
  ScoreRule,
} from '@/lib/types';

const SCORE_COLORS: ScoreColorToken[] = [
  'score-1',
  'score-2',
  'score-3',
  'score-4',
  'score-5',
];

const COLOR_BG_MAP: Record<ScoreColorToken, string> = {
  'score-1': 'bg-score-1 text-on-primary',
  'score-2': 'bg-score-2 text-on-surface',
  'score-3': 'bg-score-3 text-on-surface',
  'score-4': 'bg-score-4 text-on-surface',
  'score-5': 'bg-score-5 text-on-surface',
};

const OPERATORS: ScoreOperator[] = ['=', '>=', '<=', '>', '<', 'antara'];

interface ScoreRulesDrawerProps {
  item: KpiIndicatorItem | null;
  open: boolean;
  onClose: () => void;
  onSave: (itemId: string, rules: ScoreRule[]) => void;
}

export function ScoreRulesDrawer({ item, open, onClose, onSave }: ScoreRulesDrawerProps) {
  if (!item) return null;
  return (
    <ScoreRulesDrawerInner
      key={`${item.id}-${open ? 'open' : 'closed'}`}
      item={item}
      open={open}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

function ScoreRulesDrawerInner({
  item,
  open,
  onClose,
  onSave,
}: {
  item: KpiIndicatorItem;
  open: boolean;
  onClose: () => void;
  onSave: (itemId: string, rules: ScoreRule[]) => void;
}) {
  const [rules, setRules] = useState<ScoreRule[]>(() =>
    (item.scoreRules || []).map((r) => ({ ...r }))
  );

  const isYesNo = item.unitType === 'yes_no' || item.kind === 'Ya/Tidak';
  const validation = useMemo(
    () => validateScoreRules({ ...item, scoreRules: rules }),
    [item, rules]
  );

  const conflictSet = useMemo(
    () => new Set(validation.conflictingRuleIds),
    [validation.conflictingRuleIds]
  );

  const sortedForPreview = useMemo(() => {
    return [...rules].sort((a, b) => a.level - b.level);
  }, [rules]);

  const handleAddRule = () => {
    const usedLevels = new Set(rules.map((r) => r.level));
    const available = ([1, 2, 3, 4, 5] as const).find((l) => !usedLevels.has(l)) || 5;
    const newRule: ScoreRule = isYesNo
      ? {
          id: `sr-${Date.now()}-${rules.length}`,
          level: available,
          operator: '=',
          value1: available >= 3 ? 'Ya' : 'Tidak',
          color: `score-${available}` as ScoreColorToken,
        }
      : {
          id: `sr-${Date.now()}-${rules.length}`,
          level: available,
          operator: available === 1 ? '<' : available === 5 ? '>=' : 'antara',
          value1: available === 1 ? '60' : available === 5 ? '100' : '80',
          value2: available === 1 || available === 5 ? undefined : '94,999',
          color: `score-${available}` as ScoreColorToken,
        };
    setRules((prev) => [...prev, newRule]);
  };

  const handleApplyPreset = () => {
    if (isYesNo) {
      setRules([
        { id: `sr-pre-${Date.now()}-1`, level: 1, operator: '=', value1: 'Tidak', color: 'score-1' },
        { id: `sr-pre-${Date.now()}-5`, level: 5, operator: '=', value1: 'Ya', color: 'score-5' },
      ]);
      return;
    }

    if (item.direction === 'Makin rendah makin baik') {
      setRules([
        { id: `sr-pre-${Date.now()}-5`, level: 5, operator: '<=', value1: '2', color: 'score-5' },
        { id: `sr-pre-${Date.now()}-4`, level: 4, operator: 'antara', value1: '2,001', value2: '4', color: 'score-4' },
        { id: `sr-pre-${Date.now()}-3`, level: 3, operator: 'antara', value1: '4,001', value2: '7', color: 'score-3' },
        { id: `sr-pre-${Date.now()}-2`, level: 2, operator: 'antara', value1: '7,001', value2: '10', color: 'score-2' },
        { id: `sr-pre-${Date.now()}-1`, level: 1, operator: '>', value1: '10', color: 'score-1' },
      ]);
      return;
    }

    setRules([
      { id: `sr-pre-${Date.now()}-1`, level: 1, operator: '<', value1: '60', color: 'score-1' },
      { id: `sr-pre-${Date.now()}-2`, level: 2, operator: 'antara', value1: '60', value2: '79,999', color: 'score-2' },
      { id: `sr-pre-${Date.now()}-3`, level: 3, operator: 'antara', value1: '80', value2: '94,999', color: 'score-3' },
      { id: `sr-pre-${Date.now()}-4`, level: 4, operator: 'antara', value1: '95', value2: '99,999', color: 'score-4' },
      { id: `sr-pre-${Date.now()}-5`, level: 5, operator: '>=', value1: '100', color: 'score-5' },
    ]);
  };

  const updateRule = (id: string, patch: Partial<ScoreRule>) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const next = { ...r, ...patch };
        if (patch.operator && patch.operator !== 'antara') {
          next.value2 = undefined;
        }
        return next;
      })
    );
  };

  const cycleColor = (id: string) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const idx = SCORE_COLORS.indexOf(r.color);
        const nextColor = SCORE_COLORS[(idx + 1) % SCORE_COLORS.length];
        return { ...r, color: nextColor };
      })
    );
  };

  const removeRule = (id: string) => {
    setRules((prev) => prev.filter((r) => r.id !== id));
  };

  const subtitle = isYesNo
    ? 'Atur pemetaan nilai Ya / Tidak untuk setiap tingkat skor 1 sampai 5.'
    : (item.scoreSource || 'Pencapaian') === 'Pencapaian'
      ? 'Atur rentang nilai pencapaian (%) untuk setiap tingkat skor 1 sampai 5.'
      : `Atur rentang nilai langsung (${item.unitName}) untuk setiap tingkat skor 1 sampai 5.`;

  return (
    <RightDrawer
      open={open}
      onClose={onClose}
      widthClass="w-[720px]"
      title={`Aturan Skor: ${item.name}`}
      description={subtitle}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(item.id, rules);
              onClose();
            }}
            className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors"
          >
            Simpan aturan skor
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {/* Coverage Preview Bar */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-on-surface">Pratinjau cakupan nilai</span>
            <span className="text-[12px] text-on-surface-muted tabular-nums">
              {isYesNo ? 'Ya / Tidak' : '0 — ∞'}
            </span>
          </div>
          {sortedForPreview.length === 0 ? (
            <div className="w-full h-7 rounded-lg border border-dashed border-border bg-surface-subtle flex items-center justify-center text-[12px] text-on-surface-muted">
              Belum ada aturan skor
            </div>
          ) : (
            <div className="w-full h-7 rounded-lg overflow-hidden flex border border-border">
              {sortedForPreview.map((r, idx) => {
                const widthClass =
                  sortedForPreview.length === 2
                    ? 'flex-1'
                    : idx === 0
                      ? 'w-[28%]'
                      : idx === sortedForPreview.length - 1
                        ? 'flex-1'
                        : 'w-[18%]';
                const shortText =
                  r.operator === 'antara'
                    ? `${r.level}`
                    : r.operator === '='
                      ? `${r.level} (${r.value1})`
                      : `${r.level} (${r.operator}${r.value1})`;
                return (
                  <div
                    key={r.id}
                    className={`${widthClass} ${COLOR_BG_MAP[r.color]} flex items-center justify-center text-[12px] font-medium tabular-nums px-1 truncate`}
                    title={`Level ${r.level}: ${r.operator} ${r.value1}${r.value2 ? ` - ${r.value2}` : ''}`}
                  >
                    {shortText}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Inline Validation Alert (Overlap or Gap) */}
        {validation.alertMessage && (
          <div
            role="alert"
            className="rounded-lg bg-danger-soft border border-danger/30 px-4 py-3 flex items-center gap-2.5 text-on-danger-soft"
          >
            <AlertCircle className="w-[18px] h-[18px] text-danger shrink-0" />
            <span className="text-[12px] font-medium">{validation.alertMessage}</span>
          </div>
        )}

        {/* Editable Score Rules: Mobile Cards (<sm) + Desktop Table (sm+) */}
        <div className="sm:hidden flex flex-col gap-3">
          {rules.length === 0 ? (
            <div className="border border-border rounded-xl px-4 py-8 text-center text-[13px] text-on-surface-muted">
              Belum ada aturan skor. Klik &ldquo;Tambah aturan&rdquo; atau gunakan templat standar.
            </div>
          ) : (
            rules.map((rule) => {
              const isConflict = conflictSet.has(rule.id);
              const isBetween = rule.operator === 'antara';
              return (
                <div
                  key={`mobile-${rule.id}`}
                  className={`border rounded-xl p-3.5 flex flex-col gap-3 ${
                    isConflict ? 'border-danger bg-danger-soft/20' : 'border-border bg-surface'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Level aturan ${rule.id}`}
                        value={rule.level}
                        onChange={(e) =>
                          updateRule(rule.id, { level: Number(e.target.value) as 1 | 2 | 3 | 4 | 5 })
                        }
                        className="rounded-lg border border-border bg-surface text-[13px] font-semibold text-on-surface py-1.5 px-2 tabular-nums focus:outline-none focus:border-primary"
                      >
                        {[1, 2, 3, 4, 5].map((lvl) => (
                          <option key={lvl} value={lvl}>
                            Level {lvl}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => cycleColor(rule.id)}
                        title="Klik untuk ganti warna skor"
                        aria-label={`Pilih warna Level ${rule.level}`}
                        className={`w-6 h-6 rounded-full border border-border inline-block shrink-0 ${
                          COLOR_BG_MAP[rule.color]
                        }`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeRule(rule.id)}
                      aria-label={`Hapus aturan Level ${rule.level}`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-muted hover:text-danger hover:bg-danger-soft transition-colors"
                    >
                      <Trash2 className="w-[18px] h-[18px]" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-on-surface-muted">Operator</span>
                      <select
                        aria-label={`Operator Level ${rule.level}`}
                        value={rule.operator}
                        disabled={isYesNo}
                        onChange={(e) =>
                          updateRule(rule.id, { operator: e.target.value as ScoreOperator })
                        }
                        className="w-full rounded-lg border border-border bg-surface text-[13px] text-on-surface py-1.5 px-2 disabled:bg-surface-muted disabled:text-on-surface-muted focus:outline-none focus:border-primary"
                      >
                        {OPERATORS.map((op) => (
                          <option key={op} value={op}>
                            {op}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-on-surface-muted">Nilai 1</span>
                      {isYesNo ? (
                        <select
                          aria-label={`Nilai 1 Level ${rule.level}`}
                          value={rule.value1}
                          onChange={(e) => updateRule(rule.id, { value1: e.target.value })}
                          className={`w-full rounded-lg border bg-surface text-[13px] text-on-surface py-1.5 px-2 focus:outline-none focus:border-primary ${
                            isConflict ? 'border-danger' : 'border-border'
                          }`}
                        >
                          <option value="Ya">Ya</option>
                          <option value="Tidak">Tidak</option>
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={rule.value1}
                          onChange={(e) => updateRule(rule.id, { value1: e.target.value })}
                          aria-label={`Nilai 1 Level ${rule.level}`}
                          placeholder="0"
                          className={`w-full rounded-lg border bg-surface text-[13px] text-on-surface py-1.5 px-2 tabular-nums focus:outline-none focus:border-primary ${
                            isConflict ? 'border-danger' : 'border-border'
                          }`}
                        />
                      )}
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-on-surface-muted">Nilai 2</span>
                      {isBetween && !isYesNo ? (
                        <input
                          type="text"
                          value={rule.value2 || ''}
                          onChange={(e) => updateRule(rule.id, { value2: e.target.value })}
                          aria-label={`Nilai 2 Level ${rule.level}`}
                          placeholder="0"
                          className={`w-full rounded-lg border bg-surface text-[13px] text-on-surface py-1.5 px-2 tabular-nums focus:outline-none focus:border-primary ${
                            isConflict ? 'border-danger' : 'border-border'
                          }`}
                        />
                      ) : (
                        <input
                          type="text"
                          value=""
                          disabled
                          aria-label={`Nilai 2 Level ${rule.level}`}
                          placeholder="—"
                          className="w-full rounded-lg border border-border bg-surface-muted text-[13px] text-on-surface-muted py-1.5 px-2 cursor-not-allowed"
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden sm:block border border-border rounded-xl overflow-hidden">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-subtle border-b border-border">
                <tr>
                  <th scope="col" className="px-3 py-2.5 text-[12px] font-medium text-on-surface-muted">
                    Level
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-[12px] font-medium text-on-surface-muted">
                    Operator
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-[12px] font-medium text-on-surface-muted">
                    Nilai 1
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-[12px] font-medium text-on-surface-muted">
                    Nilai 2
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-[12px] font-medium text-on-surface-muted text-center">
                    Warna
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-[12px] font-medium text-on-surface-muted text-right">
                    <span className="sr-only">Hapus</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rules.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[13px] text-on-surface-muted">
                      Belum ada aturan skor. Klik &ldquo;Tambah aturan&rdquo; atau gunakan templat standar.
                    </td>
                  </tr>
                ) : (
                  rules.map((rule) => {
                    const isConflict = conflictSet.has(rule.id);
                    const isBetween = rule.operator === 'antara';
                    return (
                      <tr
                        key={rule.id}
                        className={isConflict ? 'bg-danger-soft/30' : 'hover:bg-surface-subtle/40'}
                      >
                        <td className="px-3 py-2.5">
                          <select
                            aria-label={`Level aturan ${rule.id}`}
                            value={rule.level}
                            onChange={(e) =>
                              updateRule(rule.id, { level: Number(e.target.value) as 1 | 2 | 3 | 4 | 5 })
                            }
                            className="rounded-lg border border-border bg-surface text-[14px] font-semibold text-on-surface py-1.5 px-2 tabular-nums focus:outline-none focus:border-primary"
                          >
                            {[1, 2, 3, 4, 5].map((lvl) => (
                              <option key={lvl} value={lvl}>
                                Level {lvl}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2.5">
                          <select
                            aria-label={`Operator Level ${rule.level}`}
                            value={rule.operator}
                            disabled={isYesNo}
                            onChange={(e) =>
                              updateRule(rule.id, { operator: e.target.value as ScoreOperator })
                            }
                            className="w-28 rounded-lg border border-border bg-surface text-[14px] text-on-surface py-1.5 px-2 disabled:bg-surface-muted disabled:text-on-surface-muted focus:outline-none focus:border-primary"
                          >
                            {OPERATORS.map((op) => (
                              <option key={op} value={op}>
                                {op}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2.5">
                          {isYesNo ? (
                            <select
                              aria-label={`Nilai 1 Level ${rule.level}`}
                              value={rule.value1}
                              onChange={(e) => updateRule(rule.id, { value1: e.target.value })}
                              className={`w-24 rounded-lg border bg-surface text-[14px] text-on-surface py-1.5 px-2 focus:outline-none focus:border-primary ${
                                isConflict ? 'border-danger' : 'border-border'
                              }`}
                            >
                              <option value="Ya">Ya</option>
                              <option value="Tidak">Tidak</option>
                            </select>
                          ) : (
                            <input
                              type="text"
                              value={rule.value1}
                              onChange={(e) => updateRule(rule.id, { value1: e.target.value })}
                              aria-label={`Nilai 1 Level ${rule.level}`}
                              placeholder="0"
                              className={`w-24 rounded-lg border bg-surface text-[14px] text-on-surface py-1.5 px-2.5 tabular-nums focus:outline-none focus:border-primary ${
                                isConflict ? 'border-danger' : 'border-border'
                              }`}
                            />
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          {isBetween && !isYesNo ? (
                            <input
                              type="text"
                              value={rule.value2 || ''}
                              onChange={(e) => updateRule(rule.id, { value2: e.target.value })}
                              aria-label={`Nilai 2 Level ${rule.level}`}
                              placeholder="0"
                              className={`w-24 rounded-lg border bg-surface text-[14px] text-on-surface py-1.5 px-2.5 tabular-nums focus:outline-none focus:border-primary ${
                                isConflict ? 'border-danger' : 'border-border'
                              }`}
                            />
                          ) : (
                            <input
                              type="text"
                              value=""
                              disabled
                              aria-label={`Nilai 2 Level ${rule.level}`}
                              placeholder="—"
                              className="w-24 rounded-lg border border-border bg-surface-muted text-[14px] text-on-surface-muted py-1.5 px-2.5 cursor-not-allowed"
                            />
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => cycleColor(rule.id)}
                            title="Klik untuk ganti warna skor"
                            aria-label={`Pilih warna Level ${rule.level}`}
                            className={`w-6 h-6 rounded-full border border-border inline-block align-middle transition-transform hover:scale-110 ${
                              COLOR_BG_MAP[rule.color]
                            }`}
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => removeRule(rule.id)}
                            aria-label={`Hapus aturan Level ${rule.level}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-muted hover:text-danger hover:bg-danger-soft transition-colors"
                          >
                            <Trash2 className="w-[18px] h-[18px]" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleAddRule}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors"
          >
            <Plus className="w-[18px] h-[18px]" />
            <span>Tambah aturan</span>
          </button>

          {rules.length === 0 && (
            <button
              type="button"
              onClick={handleApplyPreset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary-soft text-on-primary-soft hover:bg-primary/15 text-[13px] font-medium transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>Isi templat standar</span>
            </button>
          )}
        </div>
      </div>
    </RightDrawer>
  );
}
