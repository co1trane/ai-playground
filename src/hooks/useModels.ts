import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { fetchModels, filterModelsByCapability } from '@/lib/openrouter/models';
import type { ModelCapability } from '@/stores/useModelStore';
import type { OpenRouterModel } from '@/lib/openrouter/types';

/** 拉取全量模型目录，24h 缓存 */
export function useAllModels() {
  return useQuery({
    queryKey: ['openrouter', 'models'],
    queryFn: fetchModels,
    staleTime: 1000 * 60 * 60 * 24,
    gcTime: 1000 * 60 * 60 * 24 * 7,
    refetchOnWindowFocus: false,
  });
}

/** 按能力过滤后的模型目录 */
export function useModels(capability: ModelCapability) {
  const { data, ...rest } = useAllModels();
  const filtered = useMemo<OpenRouterModel[]>(
    () => (data ? filterModelsByCapability(data, capability) : []),
    [data, capability]
  );
  return { data: filtered, ...rest };
}
