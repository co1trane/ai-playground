import { useCallback, useState } from 'react';
import { useAuthStore } from '@/stores/useAuthStore';

/**
 * 在需要调用 AI 的页面使用本 hook。
 * 返回一个 ensureKey() 函数：若无 Key 则打开 Dialog，返回 false；有 Key 返回 true。
 */
export function useRequireApiKey() {
  const hasKey = useAuthStore((s) => !!s.apiKey);
  const [dialogOpen, setDialogOpen] = useState(false);

  const ensureKey = useCallback((): boolean => {
    if (hasKey) return true;
    setDialogOpen(true);
    return false;
  }, [hasKey]);

  return {
    hasKey,
    ensureKey,
    dialogOpen,
    setDialogOpen,
  };
}
