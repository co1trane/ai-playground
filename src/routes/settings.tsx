import { useState } from 'react';
import { Database, Key, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { useAuthStore } from '@/stores/useAuthStore';
import { useModelStore } from '@/stores/useModelStore';
import { db } from '@/lib/db';
import { maskKey } from '@/lib/utils';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ApiKeyDialog } from '@/components/auth/ApiKeyDialog';

export function SettingsPage() {
  const apiKey = useAuthStore((s) => s.apiKey);
  const clearApiKey = useAuthStore((s) => s.clearApiKey);
  const favorites = useModelStore((s) => s.favorites);
  const toggleFavorite = useModelStore((s) => s.toggleFavorite);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [imageCount, setImageCount] = useState<number | null>(null);

  async function refreshCount() {
    const n = await db.images.count();
    setImageCount(n);
  }

  // 首次渲染获取一次
  if (imageCount === null) {
    void refreshCount();
  }

  async function handleClearImages() {
    if (!confirm('确定清空所有画廊图片？此操作不可恢复。')) return;
    await db.images.clear();
    await refreshCount();
    toast.success('已清空画廊');
  }

  async function handleClearAll() {
    if (!confirm('确定清除全部本地数据？包括 API Key、模型偏好、画廊、对话，所有数据不可恢复。'))
      return;
    await db.delete();
    localStorage.clear();
    toast.success('已清除全部数据，页面将刷新');
    setTimeout(() => window.location.reload(), 800);
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-6">
      <h2 className="text-xl font-semibold">设置</h2>

      {/* API Key */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Key className="h-4 w-4" />
            API Key
          </CardTitle>
          <CardDescription>
            OpenRouter API Key。仅保存在本浏览器的 localStorage 中。
          </CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between">
          {apiKey ? (
            <Badge variant="outline" className="font-mono">
              {maskKey(apiKey)}
            </Badge>
          ) : (
            <span className="text-sm text-muted-foreground">未配置</span>
          )}
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
              {apiKey ? '更换' : '设置'}
            </Button>
            {apiKey && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  clearApiKey();
                  toast.info('API Key 已清除');
                }}
              >
                清除
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 收藏模型 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Star className="h-4 w-4" />
            收藏的模型
          </CardTitle>
          <CardDescription>共 {favorites.length} 个</CardDescription>
        </CardHeader>
        <CardContent>
          {favorites.length === 0 ? (
            <div className="text-sm text-muted-foreground">
              还没有收藏任何模型。在模型选择器中点击星标收藏。
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {favorites.map((id) => (
                <Badge
                  key={id}
                  variant="secondary"
                  className="cursor-pointer gap-1 py-1 pr-1 font-mono"
                  onClick={() => toggleFavorite(id)}
                  title="点击取消收藏"
                >
                  {id}
                  <Trash2 className="h-3 w-3 opacity-60 hover:opacity-100" />
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 数据管理 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Database className="h-4 w-4" />
            本地数据
          </CardTitle>
          <CardDescription>画廊图片存储在 IndexedDB 中</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">画廊图片</span>
            <span>{imageCount ?? '—'} 张</span>
          </div>
          <Separator />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={handleClearImages}>
              清空画廊
            </Button>
            <Button variant="destructive" size="sm" onClick={handleClearAll}>
              清除全部本地数据
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="text-xs text-muted-foreground">
        版本 v0.1.0 · 基于 OpenRouter + React 19 + Vite
      </div>

      <ApiKeyDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}
