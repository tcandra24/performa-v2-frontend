export const qk = {
  me: ["auth", "me"] as const,
  // Tahap 2+: companies: (p?: object) => ['master', 'companies', p] as const, dst.
  master: (resource: string, params?: object) => ["master", resource, params ?? null] as const,
  kpi: (resource: string, params?: object) => ["kpi", resource, params ?? null] as const,
  setting: (resource: string, params?: object) => ["setting", resource, params ?? null] as const,
};
