import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Download,
  Heart,
  ImageOff,
  Images as ImagesIcon,
  Paintbrush,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { db, type ImageMode, type ImageRecord } from '@/lib/db';
import { cn, downloadBlob, formatDate, formatUSD } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type Filter = 'all' | 'text-to-image' | 'image-to-image' | 'favorite';

export function GalleryPage() {
  const [filter, setFilter] = useState<Filter>('all');
  const [keyword, setKeyword] = useState('');
  const [selected, setSelected] = useState<ImageRecord | null>(null);

  const records = useLiveQuery(async () => {
    const all = await db.images.orderBy('createdAt').reverse().toArray();
    return all;
  }, []);

  const filtered = useMemo(() => {
    if (!records) return [];
    return records.filter((r) => {
      if (filter === 'favorite' && !r.favorite) return false;
      if (filter === 'text-to-image' && r.mode !== 'text-to-image') return false;
      if (filter === 'image-to-image' && r.mode !== 'image-to-image') return false;
      if (keyword.trim()) {
        const kw = keyword.toLowerCase();
        const hay = `${r.prompt} ${r.model} ${r.negativePrompt ?? ''}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [records, filter, keyword]);

  async function handleDelete(id: string) {
    await db.images.delete(id);
    toast.success('已删除');
    if (selected?.id === id) setSelected(null);
  }

  async function toggleFav(id: string, next: boolean) {
    await db.images.update(id, { favorite: next });
  }

  async function handleClearAll() {
    if (!confirm('确定清空所有画廊记录？此操作不可恢复。')) return;
    await db.images.clear();
    toast.success('画廊已清空');
  }

  return (
    <div className="mx-auto w-full max-w-6xl p-6">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <ImagesIcon className="h-5 w-5" />
            画廊
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            所有生成过的图片都保存在本地 IndexedDB，共 {records?.length ?? 0} 张
          </p>
        </div>
        {(records?.length ?? 0) > 0 && (
          <Button variant="ghost" size="sm" onClick={handleClearAll}>
            <Trash2 className="h-4 w-4" />
            清空
          </Button>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList>
            <TabsTrigger value="all">全部</TabsTrigger>
            <TabsTrigger value="text-to-image">文生图</TabsTrigger>
            <TabsTrigger value="image-to-image">图生图</TabsTrigger>
            <TabsTrigger value="favorite">收藏</TabsTrigger>
          </TabsList>
        </Tabs>
        <Input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="搜索 prompt 或模型…"
          className="max-w-xs"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="flex min-h-[300px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-sm text-muted-foreground">
          <ImageOff className="h-8 w-8" />
          <span>{records && records.length > 0 ? '没有匹配的图片' : '画廊为空，去生成一些图片吧'}</span>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filtered.map((r) => (
            <GalleryCard
              key={r.id}
              record={r}
              onOpen={() => setSelected(r)}
              onFav={(fav) => toggleFav(r.id, fav)}
              onDelete={() => handleDelete(r.id)}
            />
          ))}
        </div>
      )}

      <ImageDetailDialog record={selected} onClose={() => setSelected(null)} onDelete={handleDelete} />
    </div>
  );
}

function GalleryCard({
  record,
  onOpen,
  onFav,
  onDelete,
}: {
  record: ImageRecord;
  onOpen: () => void;
  onFav: (next: boolean) => void;
  onDelete: () => void;
}) {
  const url = useMemo(() => URL.createObjectURL(record.outputBlob), [record.outputBlob]);
  // 注意：这里不 revoke，画廊生命周期内共享 URL；整页卸载时由 GC 清理

  return (
    <div className="group relative aspect-square overflow-hidden rounded-md border bg-muted">
      <button type="button" onClick={onOpen} className="block h-full w-full">
        <img src={url} alt={record.prompt} className="h-full w-full object-cover" />
      </button>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/70 to-transparent p-2 opacity-0 transition-opacity group-hover:opacity-100">
        <Badge variant="secondary" className="pointer-events-auto text-[10px]">
          {record.mode === 'text-to-image' ? '文生图' : '图生图'}
        </Badge>
        <div className="pointer-events-auto flex items-center gap-1">
          <IconBtn
            title={record.favorite ? '取消收藏' : '收藏'}
            onClick={(e) => {
              e.stopPropagation();
              onFav(!record.favorite);
            }}
          >
            <Heart
              className={cn(
                'h-3.5 w-3.5',
                record.favorite && 'fill-red-500 text-red-500'
              )}
            />
          </IconBtn>
          <IconBtn
            title="下载"
            onClick={(e) => {
              e.stopPropagation();
              downloadBlob(
                record.outputBlob,
                `ai-playground-${record.id}.${record.mimeType.split('/')[1] || 'png'}`
              );
            }}
          >
            <Download className="h-3.5 w-3.5" />
          </IconBtn>
          <IconBtn
            title="删除"
            onClick={(e) => {
              e.stopPropagation();
              if (confirm('删除这张图片？')) onDelete();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </IconBtn>
        </div>
      </div>
    </div>
  );
}

function IconBtn({
  children,
  onClick,
  title,
}: {
  children: React.ReactNode;
  onClick: React.MouseEventHandler<HTMLButtonElement>;
  title: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="rounded bg-black/50 p-1.5 text-white transition-colors hover:bg-black/70"
    >
      {children}
    </button>
  );
}

function ImageDetailDialog({
  record,
  onClose,
  onDelete,
}: {
  record: ImageRecord | null;
  onClose: () => void;
  onDelete: (id: string) => void;
}) {
  const outputUrl = useMemo(
    () => (record ? URL.createObjectURL(record.outputBlob) : ''),
    [record]
  );
  const inputUrl = useMemo(
    () => (record?.inputImageBlob ? URL.createObjectURL(record.inputImageBlob) : ''),
    [record]
  );

  if (!record) return null;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            {record.mode === 'text-to-image' ? '文生图' : '图生图'} · {record.model}
          </DialogTitle>
          <DialogDescription>{formatDate(record.createdAt)}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            {inputUrl && (
              <div>
                <div className="mb-1 text-xs text-muted-foreground">源图</div>
                <img src={inputUrl} className="w-full rounded-md border bg-muted" alt="input" />
              </div>
            )}
            <div>
              <div className="mb-1 text-xs text-muted-foreground">生成图</div>
              <img src={outputUrl} className="w-full rounded-md border bg-muted" alt="output" />
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <InfoRow label="Prompt">
              <p className="whitespace-pre-wrap break-words">{record.prompt}</p>
            </InfoRow>
            {record.negativePrompt && (
              <InfoRow label="Negative Prompt">
                <p className="whitespace-pre-wrap break-words text-muted-foreground">
                  {record.negativePrompt}
                </p>
              </InfoRow>
            )}
            <InfoRow label="参数">
              <pre className="overflow-x-auto rounded bg-muted p-2 text-xs">
                {JSON.stringify(record.params, null, 2)}
              </pre>
            </InfoRow>
            {record.costUSD !== undefined && (
              <InfoRow label="成本">{formatUSD(record.costUSD)}</InfoRow>
            )}

            <div className="flex items-center gap-2 pt-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  downloadBlob(
                    record.outputBlob,
                    `ai-playground-${record.id}.${record.mimeType.split('/')[1] || 'png'}`
                  )
                }
              >
                <Download className="h-4 w-4" />
                下载
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  await db.images.update(record.id, { favorite: !record.favorite });
                }}
              >
                <Heart
                  className={cn('h-4 w-4', record.favorite && 'fill-red-500 text-red-500')}
                />
                {record.favorite ? '取消收藏' : '收藏'}
              </Button>
              {record.mode === 'text-to-image' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    // 跳转到图生图并把这张图当源图（通过 sessionStorage 临时传递 blob）
                    const reader = new FileReader();
                    reader.onload = () => {
                      try {
                        sessionStorage.setItem(
                          'ai-playground:seed-input',
                          JSON.stringify({
                            dataUrl: reader.result,
                            prompt: record.prompt,
                          })
                        );
                        window.location.hash = '';
                        window.location.pathname = window.location.pathname.replace(
                          /\/gallery$/,
                          '/img2img'
                        );
                        window.location.href = window.location.pathname;
                      } catch {
                        toast.error('跳转失败');
                      }
                    };
                    reader.readAsDataURL(record.outputBlob);
                  }}
                >
                  <Paintbrush className="h-4 w-4" />
                  用此图图生图
                </Button>
              )}
              <Button
                size="sm"
                variant="destructive"
                onClick={() => {
                  if (confirm('删除这张图片？')) onDelete(record.id);
                }}
              >
                <Trash2 className="h-4 w-4" />
                删除
              </Button>
              <Button size="sm" variant="ghost" onClick={onClose} className="ml-auto">
                <X className="h-4 w-4" />
                关闭
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="text-sm">{children}</div>
    </div>
  );
}

/** 外部未直接使用的类型导出，避免 TS unused 警告 */
export type _GalleryMode = ImageMode;
