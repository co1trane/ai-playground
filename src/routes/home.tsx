import { Link } from 'react-router-dom';
import { ImagePlus, Images, Paintbrush, Sparkles } from 'lucide-react';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuthStore } from '@/stores/useAuthStore';
import { Badge } from '@/components/ui/badge';

const features = [
  {
    to: '/image',
    icon: ImagePlus,
    title: '文生图',
    description: '输入 prompt，选择模型，让 AI 为你生成图像。',
    badge: 'Phase 1',
  },
  {
    to: '/image/img2img',
    icon: Paintbrush,
    title: '图生图',
    description: '上传参考图并描述改动，让 AI 在原图基础上生成新图。',
    badge: 'Phase 1',
  },
  {
    to: '/image/gallery',
    icon: Images,
    title: '画廊',
    description: '浏览所有生成记录，再次生成、下载或收藏。',
    badge: 'Phase 1',
  },
];

export function HomePage() {
  const hasKey = useAuthStore((s) => !!s.apiKey);

  return (
    <div className="mx-auto w-full max-w-5xl p-6">
      <div className="mb-8 flex items-center gap-3">
        <div className="rounded-lg bg-primary/10 p-2">
          <Sparkles className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">欢迎来到 AI Playground</h1>
          <p className="text-sm text-muted-foreground">
            基于 OpenRouter，一站式体验图像生成 · 对话 · 视觉 等 AI 能力
          </p>
        </div>
      </div>

      {!hasKey && (
        <Card className="mb-6 border-amber-300 bg-amber-50/50">
          <CardHeader>
            <CardTitle className="text-base">请先配置 API Key</CardTitle>
            <CardDescription>
              右上角「输入 Key」即可。Key 仅保存在你的浏览器，所有请求都从浏览器直接发往 OpenRouter。
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {features.map((f) => (
          <Link key={f.to} to={f.to} className="group">
            <Card className="h-full transition-colors hover:border-primary">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="rounded-md bg-secondary p-2">
                    <f.icon className="h-5 w-5" />
                  </div>
                  <Badge variant="outline">{f.badge}</Badge>
                </div>
                <CardTitle className="mt-3 group-hover:text-primary">{f.title}</CardTitle>
                <CardDescription>{f.description}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-10 space-y-2 text-xs text-muted-foreground">
        <p>Tip · 所有数据（图片、对话）存储在本地 IndexedDB，清除浏览器数据会丢失。</p>
        <p>Tip · 生成前请在右上角配置 OpenRouter API Key。</p>
      </div>
    </div>
  );
}
