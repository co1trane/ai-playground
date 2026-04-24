import { Suspense, useEffect, useState } from 'react';
import { createHashRouter, RouterProvider, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';

import { RootLayout } from '@/routes/root';
import { HomePage } from '@/routes/home';
import { TextToImagePage } from '@/routes/image/text-to-image';
import { ImageToImagePage } from '@/routes/image/image-to-image';
import { GalleryPage } from '@/routes/image/gallery';
import { SettingsPage } from '@/routes/settings';
import { ApiKeyDialog } from '@/components/auth/ApiKeyDialog';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useAuthStore } from '@/stores/useAuthStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// 使用 HashRouter 便于 GitHub Pages 子路径托管（/ai-playground/）且无需服务端回退
const router = createHashRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'image', element: <TextToImagePage /> },
      { path: 'image/img2img', element: <ImageToImagePage /> },
      { path: 'image/gallery', element: <GalleryPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

function PageFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
}

/** 首次启动若没有 Key，强制弹窗 */
function FirstRunKeyGuard() {
  const hasKey = useAuthStore((s) => !!s.apiKey);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!hasKey) {
      // 延迟一个 tick，避免被 router 初始化干扰
      const t = setTimeout(() => setOpen(true), 300);
      return () => clearTimeout(t);
    }
    setOpen(false);
    return undefined;
  }, [hasKey]);

  return <ApiKeyDialog open={open} onOpenChange={setOpen} />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        <Suspense fallback={<PageFallback />}>
          <RouterProvider router={router} />
        </Suspense>
        <FirstRunKeyGuard />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
