import { useState } from 'react';
import { Key, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';

import { useAuthStore } from '@/stores/useAuthStore';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface ApiKeyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 是否强制模式：无法通过 ESC/点击遮罩关闭 */
  required?: boolean;
}

export function ApiKeyDialog({ open, onOpenChange, required }: ApiKeyDialogProps) {
  const apiKey = useAuthStore((s) => s.apiKey);
  const setApiKey = useAuthStore((s) => s.setApiKey);
  const [value, setValue] = useState(apiKey);

  function handleSave() {
    const trimmed = value.trim();
    if (!trimmed) {
      toast.error('请输入 API Key');
      return;
    }
    if (!trimmed.startsWith('sk-')) {
      toast.warning('OpenRouter Key 通常以 sk- 开头，请确认无误');
    }
    setApiKey(trimmed);
    toast.success('API Key 已保存到本地');
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        // 强制模式下不允许关闭
        if (required && !o) return;
        onOpenChange(o);
      }}
    >
      <DialogContent hideCloseButton={required} className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            OpenRouter API Key
          </DialogTitle>
          <DialogDescription>
            你的 Key 仅保存在浏览器的 localStorage 中，不会上传到任何第三方服务器。
            所有 AI 请求都由浏览器直接发往 OpenRouter。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="space-y-2">
            <Label htmlFor="api-key">API Key</Label>
            <Input
              id="api-key"
              type="password"
              autoComplete="off"
              placeholder="sk-or-v1-..."
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSave();
              }}
            />
          </div>
          <a
            href="https://openrouter.ai/keys"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            还没有 Key？去 OpenRouter 创建一个
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <DialogFooter>
          {!required && (
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              取消
            </Button>
          )}
          <Button onClick={handleSave}>保存</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
