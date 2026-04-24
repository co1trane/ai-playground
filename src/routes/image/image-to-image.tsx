import { useRef, useState } from 'react';
import { nanoid } from 'nanoid';
import imageCompression from 'browser-image-compression';
import { Loader2, Paintbrush, Upload, Download, Heart, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';

import { useAuthStore } from '@/stores/useAuthStore';
import { useModelStore } from '@/stores/useModelStore';
import { useAllModels } from '@/hooks/useModels';
import { useRequireApiKey } from '@/hooks/useRequireApiKey';
import { blobToDataURL, generateImage } from '@/lib/openrouter/image';
import { getImageUnitCost } from '@/lib/openrouter/models';
import { db, type ImageRecord } from '@/lib/db';
import { downloadBlob, formatUSD } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { ApiKeyDialog } from '@/components/auth/ApiKeyDialog';
import { ModelSelector } from '@/components/models/ModelSelector';

const SIZE_OPTIONS = [
  { label: '跟随源图', value: 'auto' },
  { label: '1024 × 1024', value: '1024x1024' },
  { label: '1024 × 1792', value: '1024x1792' },
  { label: '1792 × 1024', value: '1792x1024' },
];

interface GeneratedItem {
  id: string;
  blob: Blob;
  url: string;
  mimeType: string;
  favorite: boolean;
}

export function ImageToImagePage() {
  const apiKey = useAuthStore((s) => s.apiKey);
  const { ensureKey, dialogOpen, setDialogOpen } = useRequireApiKey();

  const modelId = useModelStore((s) => s.selected['image-to-image']) ?? 'openai/gpt-5.4-image-2';
  const { data: allModels } = useAllModels();
  const currentModel = allModels?.find((m) => m.id === modelId);
  const unitCost = currentModel ? getImageUnitCost(currentModel) : undefined;

  const [prompt, setPrompt] = useState('');
  const [size, setSize] = useState('auto');
  const [strength, setStrength] = useState(0.6);
  const [sourceBlob, setSourceBlob] = useState<Blob | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<GeneratedItem[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    try {
      toast.loading('压缩图片中…', { id: 'compress' });
      const compressed = await imageCompression(file, {
        maxSizeMB: 2,
        maxWidthOrHeight: 2048,
        useWebWorker: true,
      });
      toast.dismiss('compress');
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      setSourceBlob(compressed);
      setSourceUrl(URL.createObjectURL(compressed));
      toast.success(`已加载：${(compressed.size / 1024).toFixed(0)} KB`);
    } catch (err) {
      toast.dismiss('compress');
      toast.error(`图片处理失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  function clearSource() {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    setSourceBlob(null);
    setSourceUrl('');
  }

  async function handleGenerate() {
    if (!ensureKey()) return;
    if (!sourceBlob) {
      toast.error('请先上传一张源图');
      return;
    }
    if (!prompt.trim()) {
      toast.error('请填写 Prompt 说明你想要的改动');
      return;
    }
    setLoading(true);
    const startedAt = Date.now();
    try {
      const dataUrl = await blobToDataURL(sourceBlob);
      const result = await generateImage(
        {
          model: modelId,
          prompt: prompt.trim(),
          inputImageBase64: dataUrl,
          strength,
          size: size === 'auto' ? undefined : size,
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

      const records: ImageRecord[] = items.map((item) => ({
        id: item.id,
        createdAt: Date.now(),
        model: modelId,
        mode: 'image-to-image',
        prompt: prompt.trim(),
        params: { size, strength },
        inputImageBlob: sourceBlob,
        outputBlob: item.blob,
        mimeType: item.mimeType,
        costUSD: unitCost,
        tags: [],
        favorite: false,
      }));
      await db.images.bulkAdd(records);

      const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
      toast.success(`生成完成 · ${items.length} 张 · ${elapsed}s`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[image-to-image] failed', err);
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

  return (
    <div className="mx-auto flex w-full max-w-6xl gap-6 p-6">
      {/* 左侧：表单 */}
      <div className="w-[380px] shrink-0 space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <Paintbrush className="h-5 w-5" />
            图生图
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            上传参考图，描述改动方向，让 AI 基于原图生成新图。
          </p>
        </div>

        <div className="space-y-2">
          <Label>模型</Label>
          <ModelSelector capability="image-to-image" />
        </div>

        <div className="space-y-2">
          <Label>源图</Label>
          <div
            className="relative aspect-square w-full overflow-hidden rounded-md border border-dashed bg-muted/50 transition-colors hover:border-primary"
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
            }}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files[0];
              if (file) handleFile(file);
            }}
            onPaste={(e) => {
              const file = Array.from(e.clipboardData.files).find((f) =>
                f.type.startsWith('image/')
              );
              if (file) handleFile(file);
            }}
          >
            {sourceUrl ? (
              <>
                <img src={sourceUrl} className="h-full w-full object-cover" alt="source" />
                <button
                  type="button"
                  onClick={clearSource}
                  className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                  title="移除"
                >
                  <X className="h-4 w-4" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground hover:text-foreground"
              >
                <Upload className="h-6 w-6" />
                <span className="text-xs">点击 / 拖拽 / 粘贴图片</span>
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
              e.target.value = '';
            }}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="prompt-img2img">Prompt *</Label>
          <Textarea
            id="prompt-img2img"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="例：保留整体构图，将风格改为梵高式油画"
            rows={4}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>改动强度</Label>
            <Badge variant="outline">{strength.toFixed(2)}</Badge>
          </div>
          <Slider
            min={0}
            max={1}
            step={0.05}
            value={strength}
            onChange={(e) => setStrength(Number(e.target.value))}
          />
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>贴近原图</span>
            <span>自由发挥</span>
          </div>
        </div>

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

        {unitCost !== undefined && (
          <div className="flex items-center justify-between rounded-md bg-muted p-3 text-sm">
            <span className="text-muted-foreground">单张预估</span>
            <span className="font-medium">{formatUSD(unitCost)}</span>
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
              <Paintbrush className="h-4 w-4" />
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
            <span className="text-sm text-muted-foreground">生成中…</span>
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
                    <Button variant="ghost" size="icon" onClick={() => toggleFav(item)}>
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
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => removeItem(item)}>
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
