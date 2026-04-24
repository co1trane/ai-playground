import { useState } from 'react';
import { nanoid } from 'nanoid';
import { Loader2, Sparkles, Download, Heart, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { useAuthStore } from '@/stores/useAuthStore';
import { useModelStore } from '@/stores/useModelStore';
import { useAllModels } from '@/hooks/useModels';
import { useRequireApiKey } from '@/hooks/useRequireApiKey';
import { generateImage } from '@/lib/openrouter/image';
import { getImageUnitCost } from '@/lib/openrouter/models';
import { db, type ImageRecord } from '@/lib/db';
import { downloadBlob, formatUSD } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ApiKeyDialog } from '@/components/auth/ApiKeyDialog';
import { ModelSelector } from '@/components/models/ModelSelector';

const SIZE_OPTIONS = [
  { label: '1024 × 1024 (1:1)', value: '1024x1024' },
  { label: '1024 × 1792 (竖版)', value: '1024x1792' },
  { label: '1792 × 1024 (横版)', value: '1792x1024' },
  { label: '512 × 512', value: '512x512' },
];

const QUALITY_OPTIONS = [
  { label: '自动', value: 'auto' },
  { label: '标准', value: 'standard' },
  { label: '高清', value: 'hd' },
];

interface GeneratedItem {
  id: string;
  blob: Blob;
  url: string;
  mimeType: string;
  favorite: boolean;
}

export function TextToImagePage() {
  const apiKey = useAuthStore((s) => s.apiKey);
  const { ensureKey, dialogOpen, setDialogOpen } = useRequireApiKey();

  const modelId = useModelStore((s) => s.selected['text-to-image']) ?? 'openai/gpt-5.4-image-2';
  const { data: allModels } = useAllModels();
  const currentModel = allModels?.find((m) => m.id === modelId);
  const unitCost = currentModel ? getImageUnitCost(currentModel) : undefined;

  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [size, setSize] = useState('1024x1024');
  const [quality, setQuality] = useState('auto');
  const [n, setN] = useState(1);
  const [seed, setSeed] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<GeneratedItem[]>([]);

  async function handleGenerate() {
    if (!ensureKey()) return;
    if (!prompt.trim()) {
      toast.error('请填写 Prompt');
      return;
    }
    setLoading(true);
    const startedAt = Date.now();
    try {
      const result = await generateImage(
        {
          model: modelId,
          prompt: prompt.trim(),
          negativePrompt: negativePrompt.trim() || undefined,
          n,
          size,
          quality: quality as 'auto' | 'standard' | 'hd',
          seed: seed ? Number(seed) : undefined,
        },
        { apiKey }
      );

      const items: GeneratedItem[] = result.images.map((img) => ({
        id: nanoid(),
        blob: img.blob,
        url: URL.createObjectURL(img.blob),
        mimeType: img.mimeType,
        favorite: false,
      }));
      setResults((prev) => [...items, ...prev]);

      // 存入 Dexie
      const costPerImage = unitCost ?? 0;
      const records: ImageRecord[] = items.map((item) => ({
        id: item.id,
        createdAt: Date.now(),
        model: modelId,
        mode: 'text-to-image',
        prompt: prompt.trim(),
        negativePrompt: negativePrompt.trim() || undefined,
        params: { size, quality, n, seed: seed || undefined },
        outputBlob: item.blob,
        mimeType: item.mimeType,
        costUSD: costPerImage || undefined,
        tags: [],
        favorite: false,
      }));
      await db.images.bulkAdd(records);

      const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
      toast.success(`生成完成 · ${items.length} 张 · ${elapsed}s`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[text-to-image] failed', err);
      toast.error(`生成失败：${msg}`);
    } finally {
      setLoading(false);
    }
  }

  async function toggleFav(item: GeneratedItem) {
    const next = !item.favorite;
    setResults((prev) => prev.map((x) => (x.id === item.id ? { ...x, favorite: next } : x)));
    await db.images.update(item.id, { favorite: next });
  }

  async function removeItem(item: GeneratedItem) {
    URL.revokeObjectURL(item.url);
    setResults((prev) => prev.filter((x) => x.id !== item.id));
    await db.images.delete(item.id);
  }

  const estimatedCost = unitCost !== undefined ? unitCost * n : undefined;

  return (
    <div className="mx-auto flex w-full max-w-6xl gap-6 p-6">
      {/* 左侧：表单 */}
      <div className="w-[380px] shrink-0 space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <Sparkles className="h-5 w-5" />
            文生图
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            输入 prompt，选择模型，生成图像并自动保存到画廊。
          </p>
        </div>

        <div className="space-y-2">
          <Label>模型</Label>
          <ModelSelector capability="text-to-image" />
          {estimatedCost !== undefined && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>单张预估成本</span>
              <Badge variant="outline">{formatUSD(unitCost!)}</Badge>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="prompt">Prompt *</Label>
          <Textarea
            id="prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="例：一只赛博朋克风格的猫，霓虹灯光，8k，电影感"
            rows={5}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="neg-prompt">Negative Prompt</Label>
          <Textarea
            id="neg-prompt"
            value={negativePrompt}
            onChange={(e) => setNegativePrompt(e.target.value)}
            placeholder="不希望出现的元素（可选）"
            rows={2}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label>尺寸</Label>
            <Select value={size} onChange={(e) => setSize(e.target.value)}>
              {SIZE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <Label>质量</Label>
            <Select value={quality} onChange={(e) => setQuality(e.target.value)}>
              {QUALITY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="n">张数</Label>
            <Input
              id="n"
              type="number"
              min={1}
              max={4}
              value={n}
              onChange={(e) => setN(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="seed">Seed (可选)</Label>
            <Input
              id="seed"
              type="number"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              placeholder="留空=随机"
            />
          </div>
        </div>

        {estimatedCost !== undefined && (
          <div className="flex items-center justify-between rounded-md bg-muted p-3 text-sm">
            <span className="text-muted-foreground">本次预估</span>
            <span className="font-medium">{formatUSD(estimatedCost)}</span>
          </div>
        )}

        <Button onClick={handleGenerate} disabled={loading} className="w-full" size="lg">
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              生成中…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              生成图像
            </>
          )}
        </Button>
      </div>

      {/* 右侧：结果 */}
      <div className="flex-1 min-w-0">
        {results.length === 0 && !loading && (
          <div className="flex h-full min-h-[400px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
            生成的图片将在这里显示
          </div>
        )}
        {loading && results.length === 0 && (
          <div className="flex h-full min-h-[400px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            <span className="text-sm text-muted-foreground">生成中，这可能需要几秒到一分钟…</span>
          </div>
        )}
        {results.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {results.map((item, idx) => (
              <Card key={item.id} className="overflow-hidden p-0">
                <img
                  src={item.url}
                  alt={`result-${idx}`}
                  className="aspect-square w-full bg-muted object-cover"
                />
                <CardContent className="flex items-center justify-between p-3">
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {modelId.split('/').pop()}
                  </Badge>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => toggleFav(item)}
                      title={item.favorite ? '取消收藏' : '收藏'}
                    >
                      <Heart
                        className={
                          item.favorite
                            ? 'h-4 w-4 fill-red-500 text-red-500'
                            : 'h-4 w-4'
                        }
                      />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        downloadBlob(
                          item.blob,
                          `ai-playground-${item.id}.${item.mimeType.split('/')[1] || 'png'}`
                        )
                      }
                      title="下载"
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeItem(item)}
                      title="删除"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <ApiKeyDialog open={dialogOpen} onOpenChange={setDialogOpen} required />
    </div>
  );
}
