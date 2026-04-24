/** OpenRouter 模型目录返回结构（部分字段，按需扩展） */
export interface OpenRouterModel {
  id: string;
  name: string;
  created?: number;
  description?: string;
  context_length?: number;
  architecture?: {
    modality?: string; // e.g. "text->text", "text+image->text", "text->image"
    input_modalities?: string[];
    output_modalities?: string[];
    tokenizer?: string;
    instruct_type?: string | null;
  };
  pricing?: {
    prompt?: string; // 每 token 价格（字符串数字，单位 USD）
    completion?: string;
    image?: string; // 每张图片价格
    request?: string;
  };
  top_provider?: {
    max_completion_tokens?: number | null;
    is_moderated?: boolean;
  };
  per_request_limits?: Record<string, unknown> | null;
}

export interface OpenRouterModelsResponse {
  data: OpenRouterModel[];
}

export interface ImageGenerationParams {
  model: string;
  prompt: string;
  negativePrompt?: string;
  n?: number;
  size?: string;
  quality?: 'standard' | 'hd' | 'low' | 'medium' | 'high' | 'auto';
  seed?: number;
  /** 图生图：输入图的 base64 data url 或 纯 base64 */
  inputImageBase64?: string;
  /** 图生图：改动强度 0~1 */
  strength?: number;
  /** 其他自定义参数（将直接透传到请求 body） */
  extra?: Record<string, unknown>;
}

export interface ImageGenerationResult {
  /** 图片二进制 blob 列表 */
  images: Array<{ blob: Blob; mimeType: string }>;
  /** 原始响应（调试用） */
  raw: unknown;
  /** 本次调用预估成本（美元，若 pricing 可用） */
  costUSD?: number;
}

export class OpenRouterError extends Error {
  status: number;
  code?: string;
  raw?: unknown;

  constructor(message: string, status: number, code?: string, raw?: unknown) {
    super(message);
    this.name = 'OpenRouterError';
    this.status = status;
    this.code = code;
    this.raw = raw;
  }

  /** 用户友好提示 */
  get userMessage(): string {
    switch (this.status) {
      case 401:
        return 'API Key 无效或已过期，请在设置中更新。';
      case 402:
        return 'OpenRouter 账户余额不足，请先充值。';
      case 403:
        return '没有权限访问该模型，请更换模型或检查权限。';
      case 404:
        return '请求的端点或模型不存在。';
      case 429:
        return '请求过于频繁，请稍后再试。';
      case 500:
      case 502:
      case 503:
        return 'OpenRouter 服务暂时不可用，请稍后重试。';
      default:
        return this.message || '请求失败，请查看控制台日志。';
    }
  }
}
