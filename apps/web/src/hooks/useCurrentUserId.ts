import { useQuery } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { usersListResponseSchema, uuidSchema } from 'shared';
import { api } from '../lib/api';

const STORAGE_KEY = 'workflow-executor.userId';

function parseEnvUserId(): string | null {
  const raw = import.meta.env.VITE_DEFAULT_USER_ID as string | undefined;
  if (!raw?.trim()) return null;
  const p = uuidSchema.safeParse(raw.trim());
  return p.success ? p.data : null;
}

export function useCurrentUserId() {
  const envUserId = useMemo(() => parseEnvUserId(), []);
  const [storedId, setStoredId] = useState<string | null>(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEY);
      if (s && uuidSchema.safeParse(s).success) return s;
    } catch {
      /* ignore */
    }
    return null;
  });

  const usersQuery = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const { data } = await api.get('/users');
      return usersListResponseSchema.parse(data);
    },
  });

  const setUserId = useCallback(
    (id: string) => {
      if (!uuidSchema.safeParse(id).success) return;
      setStoredId(id);
      try {
        localStorage.setItem(STORAGE_KEY, id);
      } catch {
        /* ignore */
      }
    },
    []
  );

  const userId = useMemo(() => {
    if (envUserId) return envUserId;
    const users = usersQuery.data?.users ?? [];
    if (storedId && users.some((u) => u.id === storedId)) return storedId;
    return users[0]?.id ?? null;
  }, [envUserId, storedId, usersQuery.data?.users]);

  const isReady =
    envUserId !== null || (!usersQuery.isLoading && !usersQuery.isError);
  const needsUser =
    !envUserId &&
    !usersQuery.isLoading &&
    !usersQuery.isError &&
    (usersQuery.data?.users.length ?? 0) === 0;

  return {
    envLocksUser: Boolean(envUserId),
    userId,
    users: usersQuery.data?.users ?? [],
    usersQuery,
    setUserId,
    isReady,
    needsUser,
  };
}
