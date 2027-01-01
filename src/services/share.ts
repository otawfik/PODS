import { check, supabase } from './supabase';

export interface PodInvitePreview {
  name: string;
  description: string;
  members: number;
}

/** What a pod link shows before joining; null if the link doesn't work. */
export async function getPodInvite(podId: string, code: string): Promise<PodInvitePreview | null> {
  const row = check(
    await supabase.rpc('share_preview', { p_kind: 'pod', p_id: podId, p_code: code }),
  ) as Partial<PodInvitePreview> | null;
  return row?.name
    ? { name: row.name, description: row.description ?? '', members: row.members ?? 0 }
    : null;
}
