import Dexie, { type Table } from 'dexie';

/** 生成模式 */
export type ImageMode = 'text-to-image' | 'image-to-image';

/** 图像生成记录 */
export interface ImageRecord {
  id: string;
  createdAt: number;
  model: string;
  mode: ImageMode;
  prompt: string;
  negativePrompt?: string;
  /** 模型参数 (size/quality/n/seed/strength ...) */
  params: Record<string, unknown>;
  /** 图生图的源图 */
  inputImageBlob?: Blob;
  /** 生成的图片 */
  outputBlob: Blob;
  mimeType: string;
  /** 预估美元成本 */
  costUSD?: number;
  tags: string[];
  favorite: boolean;
}

/** Chat 消息（Phase 2 预留） */
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
  ts: number;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
  };
}

export interface ConversationRecord {
  id: string;
  createdAt: number;
  updatedAt: number;
  title: string;
  model: string;
  messages: ChatMessage[];
}

export interface PromptTemplate {
  id: string;
  name: string;
  category: 'image' | 'chat';
  content: string;
  variables: string[];
  createdAt: number;
}

class PlaygroundDB extends Dexie {
  images!: Table<ImageRecord, string>;
  conversations!: Table<ConversationRecord, string>;
  templates!: Table<PromptTemplate, string>;

  constructor() {
    super('ai-playground');
    this.version(1).stores({
      images: 'id, createdAt, model, mode, favorite, *tags',
      conversations: 'id, createdAt, updatedAt, model',
      templates: 'id, category, name',
    });
  }
}

export const db = new PlaygroundDB();
