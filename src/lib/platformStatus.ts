import type { Health, SetupCheck } from '@/lib/systemAdmin';
import { buildSetupItems, summarizeSetup } from '@/lib/setupItems';

/**
 * One answer to "is the platform healthy?" from what the system admin endpoints already say.
 * `attention` = something that breaks the platform is wrong; `watch` = it works, but something deserves a look;
 * `unknown` = nothing has loaded yet (or every call failed), so no claim is made either way.
 */
export type PlatformLevel = 'ok' | 'watch' | 'attention' | 'unknown';

export interface PlatformIssue {
  id: 'database' | 'requiredSetup' | 'failedJobs' | 'activeErrors' | 'recommendedSetup' | 'redis';
  severity: 'attention' | 'watch';
  count: number;
}

export function failedJobCount(health: Health | null): number {
  return health ? health.jobs.filter((j) => j.lastRun?.ok === false).length : 0;
}

export function platformStatus(input: { health: Health | null; setup: SetupCheck | null; activeErrors: number | null }): { level: PlatformLevel; issues: PlatformIssue[] } {
  const { health, setup, activeErrors } = input;
  if (!health && !setup && activeErrors === null) return { level: 'unknown', issues: [] };
  const issues: PlatformIssue[] = [];
  if (health?.database.ok === false) issues.push({ id: 'database', severity: 'attention', count: 1 });
  if (setup) {
    const s = summarizeSetup(buildSetupItems(setup));
    if (s.requiredMissing > 0) issues.push({ id: 'requiredSetup', severity: 'attention', count: s.requiredMissing });
  }
  const failed = failedJobCount(health);
  if (failed > 0) issues.push({ id: 'failedJobs', severity: 'attention', count: failed });
  if (health?.redis === 'unreachable') issues.push({ id: 'redis', severity: 'watch', count: 1 });
  if ((activeErrors ?? 0) > 0) issues.push({ id: 'activeErrors', severity: 'watch', count: activeErrors ?? 0 });
  if (setup) {
    const s = summarizeSetup(buildSetupItems(setup));
    if (s.recommendedMissing > 0) issues.push({ id: 'recommendedSetup', severity: 'watch', count: s.recommendedMissing });
  }
  const level: PlatformLevel = issues.some((i) => i.severity === 'attention') ? 'attention' : issues.length ? 'watch' : 'ok';
  return { level, issues };
}
