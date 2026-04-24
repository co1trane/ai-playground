import { useState } from 'react';
import { Key, LogOut } from 'lucide-react';

import { useAuthStore } from '@/stores/useAuthStore';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ApiKeyDialog } from '@/components/auth/ApiKeyDialog';
import { maskKey } from '@/lib/utils';
import { toast } from 'sonner';

export function TopBar() {
  const apiKey = useAuthStore((s) => s.apiKey);
  const clearApiKey = useAuthStore((s) => s.clearApiKey);
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <>
      <header className="flex h-14 shrink-0 items-center justify-between border-b bg-background px-4">
        <div className="text-sm text-muted-foreground">
          {apiKey ? (
            <span className="flex items-center gap-2">
              已登录
              <Badge variant="outline" className="font-mono">
                {maskKey(apiKey)}
              </Badge>
            </span>
          ) : (
            <span className="text-destructive">未配置 API Key</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
            <Key className="h-4 w-4" />
            {apiKey ? '更换 Key' : '输入 Key'}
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
              <LogOut className="h-4 w-4" />
              退出
            </Button>
          )}
        </div>
      </header>
      <ApiKeyDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </>
  );
}
