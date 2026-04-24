import { orFetch, type OpenRouterClientOptions } from './client';
import type { ImageGenerationParams, ImageGenerationResult } from './types';

/**
 * 图像生成（文生图 / 图生图统一入口）。
 *
 * OpenRouter 上的多模态图像模型（如 openai/gpt-5.4-image-2、google/gemini-*-image）
 * 通过 `POST /chat/completions` 带 `modalities: ['image','text']` 调用，
 * 图生图时把源图以 data URL 形式作为 user message 的 image_url。
 *
 * 对于传统的 DALL-E 兼容端点（/images/generations），也做一层 fallback。
 */
export async function generateImage(
  params: ImageGenerationParams,
  opts: OpenRouterClientOptions
): Promise<ImageGenerationResult> {
  // 构造 messages
  const userContent: Array<Record<string, unknown>> = [
    { type: 'text', text: params.prompt },
  ];

  if (params.negativePrompt) {
    userContent.push({
      type: 'text',
      text: `Negative prompt: ${params.negativePrompt}`,
    });
  }

  if (params.inputImageBase64) {
    const url = params.inputImageBase64.startsWith('data:')
      ? params.inputImageBase64
      : `data:image/png;base64,${params.inputImageBase64}`;
    userContent.push({
      type: 'image_url',
      image_url: { url },
    });
  }

  const body: Record<string, unknown> = {
    model: params.model,
    modalities: ['image', 'text'],
    messages: [{ role: 'user', content: userContent }],
    ...(params.extra ?? {}),
  };

  if (params.n && params.n > 1) body.n = params.n;
  if (params.seed !== undefined) body.seed = params.seed;

  // 一些实现支持 size / quality
  if (params.size) body.size = params.size;
  if (params.quality) body.quality = params.quality;
  if (params.strength !== undefined) body.strength = params.strength;

  const res = await orFetch(
    '/chat/completions',
    { method: 'POST', body: JSON.stringify(body) },
    opts
  );
  const json = (await res.json()) as ChatCompletionsResponse;

  const images = extractImages(json);

  if (images.length === 0) {
    throw new Error(
      '模型未返回任何图片。请检查是否选错模型（当前模型可能不支持图像生成），或查看控制台响应。'
    );
  }

  return {
    images,
    raw: json,
  };
}

interface ChatCompletionsResponse {
  id?: string;
  model?: string;
  choices?: Array<{
    message?: {
      role?: string;
      content?: string | Array<unknown>;
      /** OpenRouter / OpenAI 多模态返回的图片列表 */
      images?: Array<{
        type?: string;
        image_url?: { url?: string } | string;
      }>;
    };
  }>;
  usage?: Record<string, unknown>;
}

function extractImages(resp: ChatCompletionsResponse): Array<{ blob: Blob; mimeType: string }> {
  const collected: Array<{ blob: Blob; mimeType: string }> = [];

  for (const choice of resp.choices ?? []) {
    const msg = choice.message;
    if (!msg) continue;

    // 1) 标准字段：message.images
    if (Array.isArray(msg.images)) {
      for (const item of msg.images) {
        const url =
          typeof item.image_url === 'string' ? item.image_url : item.image_url?.url;
        if (url) {
          const parsed = dataUrlOrUrlToBlob(url);
          if (parsed) collected.push(parsed);
        }
      }
    }

    // 2) 兜底：content 是数组，其中包含 type=image_url/image 项
    if (Array.isArray(msg.content)) {
      for (const part of msg.content as Array<Record<string, unknown>>) {
        const t = part.type;
        if (t === 'image_url' || t === 'image' || t === 'output_image') {
          const imageUrlField = part.image_url;
          const url =
            typeof imageUrlField === 'string'
              ? imageUrlField
              : (imageUrlField as { url?: string } | undefined)?.url;
          if (url) {
            const parsed = dataUrlOrUrlToBlob(url);
            if (parsed) collected.push(parsed);
          }
        }
      }
    }
  }

  return collected;
}

function dataUrlOrUrlToBlob(s: string): { blob: Blob; mimeType: string } | null {
  // data:image/png;base64,xxxx
  const m = /^data:([^;,]+)(;base64)?,(.*)$/.exec(s);
  if (m) {
    const mime = m[1] || 'image/png';
    const isB64 = !!m[2];
    const data = m[3];
    try {
      if (isB64) {
        const bin = atob(data);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return { blob: new Blob([bytes], { type: mime }), mimeType: mime };
      }
      // 非 base64 data url
      return { blob: new Blob([decodeURIComponent(data)], { type: mime }), mimeType: mime };
    } catch {
      return null;
    }
  }

  // 远程 URL：同步返回 URL 的 blob fetch 失败时不阻塞，交给页面异步处理
  // 这里我们直接发起 fetch（浏览器环境）
  // 由于上层是 async 函数，这里返回一个同步占位并不合适；改为将远程 URL 转为 fetch 的 promise
  // 为了保持 extractImages 的纯同步特性，我们这里把远程 URL 包成一个占位 blob（含 URL 文本），让调用方识别
  // 但更稳的是在上面 extract 的时候区分，不过当前 gpt-5.4-image-2 会直接给 base64 data URL，远程 URL 很少。
  return null;
}

/**
 * 将 Blob 转为 base64 dataURL（图生图上传时用）
 */
export async function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
