/**
 * Build-time decisions for the Sentry source-map upload. Pure (reads only the env object it is given), so
 * next.config.ts and the unit test share it. Never put the token, its length or any part of it in the output.
 */
export const WEB_PROJECT = 'evuze-web';
const DEFAULT_ORG = 'ubwenge-lab';

export type SentryBuildPlan = {
  enabled: boolean;
  org: string;
  project: string;
  release: string | undefined;
  lines: string[];
  warnings: string[];
};

export function planSentryBuild(env: Record<string, string | undefined>): SentryBuildPlan {
  const enabled = Boolean(env.SENTRY_AUTH_TOKEN);
  const org = env.SENTRY_ORG || DEFAULT_ORG;
  const envProject = env.SENTRY_PROJECT;
  const forced = env.SENTRY_PROJECT_FORCE === 'true';
  // The Vercel Sentry integration injects the back-end project name; the web always uploads to evuze-web.
  const project = envProject && forced ? envProject : WEB_PROJECT;
  const release = env.VERCEL_GIT_COMMIT_SHA ? env.VERCEL_GIT_COMMIT_SHA : undefined;

  const lines: string[] = [];
  const warnings: string[] = [];
  lines.push(
    enabled
      ? `[sentry] source maps: ON -> org=${org} project=${project} release=${release ? release.slice(0, 7) : 'none'}`
      : '[sentry] source maps: OFF (SENTRY_AUTH_TOKEN not set at build time)',
  );
  lines.push(
    `[sentry] env overrides: SENTRY_ORG=${env.SENTRY_ORG ?? '(not set)'} SENTRY_PROJECT=${envProject ?? '(not set)'} SENTRY_PROJECT_FORCE=${env.SENTRY_PROJECT_FORCE ?? '(not set)'}`,
  );
  if (envProject && envProject !== WEB_PROJECT) {
    if (forced) {
      warnings.push(`[sentry] WARNING: SENTRY_PROJECT=${envProject} is used because SENTRY_PROJECT_FORCE=true (expected ${WEB_PROJECT}).`);
    } else {
      warnings.push(
        `[sentry] WARNING: SENTRY_PROJECT=${envProject} is not ${WEB_PROJECT}; ignoring it, uploading to ${WEB_PROJECT}. Set SENTRY_PROJECT_FORCE=true to override.`,
      );
    }
  }
  return { enabled, org, project, release, lines, warnings };
}
