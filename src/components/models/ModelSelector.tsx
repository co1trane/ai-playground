import { useMemo, useState } from 'react';
import { Check, ChevronDown, Loader2, Star, StarOff } from 'lucide-react';

import { useModels } from '@/hooks/useModels';
import { useModelStore, type ModelCapability } from '@/stores/useModelStore';
import { getImageUnitCost } from '@/lib/openrouter/models';
import { cn, formatUSD } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Badge } from '@/components/ui/badge';

interface ModelSelectorProps {
  capability: ModelCapability;
  /** 置顶模型 id（默认文生图/图生图都是 openai/gpt-5.4-image-2） */
  pinnedIds?: string[];
  className?: string;
}

const DEFAULT_PINNED = ['openai/gpt-5.4-image-2'];

export function ModelSelector({ capability, pinnedIds, className }: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const { data: models, isLoading, isError } = useModels(capability);

  const selected = useModelStore((s) => s.selected[capability]);
  const setSelected = useModelStore((s) => s.setSelected);
  const favorites = useModelStore((s) => s.favorites);
  const toggleFavorite = useModelStore((s) => s.toggleFavorite);

  const pinned = pinnedIds ?? DEFAULT_PINNED;

  const sorted = useMemo(() => {
    if (!models) return [];
    const rank = (id: string) => {
      const pi = pinned.indexOf(id);
      if (pi >= 0) return pi; // 置顶
      if (favorites.includes(id)) return 1000 + favorites.indexOf(id); // 收藏其次
      return 10000;
    };
    return [...models].sort((a, b) => {
      const r = rank(a.id) - rank(b.id);
      return r !== 0 ? r : a.id.localeCompare(b.id);
    });
  }, [models, favorites, pinned]);

  const selectedModel = useMemo(
    () => sorted.find((m) => m.id === selected) ?? null,
    [sorted, selected]
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn('w-full justify-between font-normal', className)}
        >
          {isLoading ? (
            <span className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              加载模型列表…
            </span>
          ) : isError ? (
            <span className="text-destructive">模型列表加载失败</span>
          ) : selectedModel ? (
            <span className="flex items-center gap-2 truncate">
              <span className="truncate">{selectedModel.id}</span>
              {pinned.includes(selectedModel.id) && (
                <Badge variant="secondary" className="shrink-0">
                  置顶
                </Badge>
              )}
            </span>
          ) : (
            <span className="text-muted-foreground">选择模型…</span>
          )}
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[480px] p-0" align="start">
        <Command
          filter={(value, search) => {
            if (!search) return 1;
            return value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0;
          }}
        >
          <CommandInput placeholder="搜索模型 id / 厂商 / 描述…" />
          <CommandList className="max-h-[360px]">
            <CommandEmpty>没有匹配的模型</CommandEmpty>
            <CommandGroup heading={`${sorted.length} 个${capabilityLabel(capability)}模型`}>
              {sorted.map((m) => {
                const unit = getImageUnitCost(m);
                const isFav = favorites.includes(m.id);
                const isPinned = pinned.includes(m.id);
                const isSelected = m.id === selected;
                return (
                  <CommandItem
                    key={m.id}
                    value={`${m.id} ${m.name ?? ''} ${m.description ?? ''}`}
                    onSelect={() => {
                      setSelected(capability, m.id);
                      setOpen(false);
                    }}
                    className="flex items-start gap-2 py-2"
                  >
                    <Check
                      className={cn(
                        'mt-1 h-4 w-4 shrink-0',
                        isSelected ? 'opacity-100' : 'opacity-0'
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium">{m.id}</span>
                        {isPinned && (
                          <Badge variant="secondary" className="shrink-0">
                            置顶
                          </Badge>
                        )}
                        {unit !== undefined && (
                          <Badge variant="outline" className="shrink-0">
                            {formatUSD(unit)}/张
                          </Badge>
                        )}
                      </div>
                      {m.name && m.name !== m.id && (
                        <div className="truncate text-xs text-muted-foreground">{m.name}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(m.id);
                      }}
                      className="rounded p-1 hover:bg-accent"
                      title={isFav ? '取消收藏' : '收藏'}
                    >
                      {isFav ? (
                        <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      ) : (
                        <StarOff className="h-4 w-4 text-muted-foreground" />
                      )}
                    </button>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function capabilityLabel(c: ModelCapability): string {
  switch (c) {
    case 'text-to-image':
      return '文生图';
    case 'image-to-image':
      return '图生图';
    case 'vision':
      return '视觉';
    case 'chat':
      return '对话';
  }
}
