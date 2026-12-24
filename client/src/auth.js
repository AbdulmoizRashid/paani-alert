import { sentinelClient } from '@better-auth/infra/client';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({ plugins: [sentinelClient()] });

/** Better Auth returns errors instead of throwing them. */
export async function must(request) {
  const { data, error } = await request;
  if (error) throw new Error(error.message || 'Sign-in failed. Try again.');
  return data;
}
