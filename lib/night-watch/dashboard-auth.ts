import 'server-only';

import { requireIdentity } from '../../cursor/identity';

/**
 * Dashboard mutations (vacation, events, devices, rescan, command) require a
 * signed-in Cursor viewer on the published app. Locally, cursor/identity.dev.ts
 * supplies a simulated viewer when CURSOR_APP_ID is unset.
 */
export async function checkDashboardAuth(request: Request): Promise<Response | null> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return null;
}
