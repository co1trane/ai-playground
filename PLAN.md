# AI Playground — 实施规划（Implementation Plan）

> 文档版本：v2.0（已按用户回答修订）
> 创建日期：2026-04-24
> 状态：**待最终确认开工**
> 目标仓库：`D:\externalCode\ai-playground\ai-playground`（greenfield）

---

## 0. 已确认的决策（Confirmed Decisions）

| # | 决策 | 选择 |
|---|------|------|
| 1 | 目标图像模型 | `openai/gpt-5.4-image-2` |
| 2 | 部署目标 | 本地运行 + **GitHub Pages** 静态托管 |
| 3 | UI 语言 | **中文**（不做国际化） |
| 4 | API Key 策略 | **localStorage + 浏览器直连 OpenRouter** |
| 5 | 持久化 | **IndexedDB（Dexie）** |
| 6 | UI 主题 | **浅色** |
| 7 | 测试 | 不写 |
| 8 | 包管理器 | **pnpm** |
| 9 | Node 版本 | 20 LTS |
| 10 | 成本提示 | MVP 就显示每次预估成本 |
| 11 | 图像场景 | **文生图 + 图生图** 都要 |
| 12 | AI SDK | **`@ai-sdk/react`** |
| 13 | 框架 | **Vite + React 19 + TypeScript**（替代 Next.js） |

---

## 1. 技术栈（Final Tech Stack）

| 分层 | 选型 | 说明 |
|------|------|------|
| 构建 | **Vite 6 + React 19 + TypeScript (strict)** | 纯 SPA，GitHub Pages 零摩擦 |
| 路由 | **React Router v7**（data mode） | Vite 环境下的事实标准 |
| UI | **Tailwind CSS v4 + shadcn/ui** | 浅色主题（`zinc` 基色） |
| AI 调用 | **`ai` + `@ai-sdk/react` + `@openrouter/ai-sdk-provider`** | 浏览器直连，用 `dangerouslyAllowBrowser` 或等价选项 |
| 状态管理 | **Zustand**（persist 中间件） | 轻量 |
| 服务端缓存 | **TanStack Query v5** | 缓存 `/api/v1/models` |
| 持久化 | **Dexie 4（IndexedDB 封装）** | 图像二进制 Blob、对话历史、模板 |
| 表单 | **React Hook Form + Zod** | Key 输入、参数校验 |
| 图标 | **lucide-react** | |
| Markdown | **react-markdown + remark-gfm + shiki** | 未来 Phase 2 对话用 |
| 代码规范 | **ESLint + Prettier** | |
| 部署 | **GitHub Actions → gh-pages branch** | vite `base: '/ai-playground/'` |

### 为什么换掉 Next.js
- 不再需要 API 代理路由（已确认浏览器直连 OpenRouter）。
- GitHub Pages 是纯静态托管，Next.js `output: 'export'` 能用但受限（不支持服务端特性、Middleware）。
- Vite 的 dev server 启动 < 1s，HMR 更快。
- 打包更小，无 SSR 框架开销。

---

## 2. 架构决策（Final Architecture）

### 2.1 API Key 处理
- 存 `localStorage`，key 名：`ai-playground:openrouter-key`。
- **浏览器直连 OpenRouter**：`https://openrouter.ai/api/v1/*`。
- OpenRouter 官方允许 CORS（`Access-Control-Allow-Origin: *` 针对带 Bearer 的请求），实测可用。
- 进入任何需要调用 AI 的页面时，若无 Key → 弹 `ApiKeyDialog`（阻塞式）。
- Settings 页提供清除/替换 Key、显示 Key 末 4 位遮罩。
- 请求需带 Headers：
  - `Authorization: Bearer <KEY>`
  - `HTTP-Referer: <当前站点 URL>`（OpenRouter 推荐，便于他们统计）
  - `X-Title: AI Playground`

### 2.2 数据库 Schema（Dexie）

```ts
// lib/db.ts
import Dexie, { Table } from 'dexie';

export interface ImageRecord {
  id: string;           // uuid
  createdAt: number;
  model: string;
  mode: 'text-to-image' | 'image-to-image';
  prompt: string;
  negativePrompt?: string;
  params: Record<string, unknown>; // size, quality, n, seed, ...
  inputImageBlob?: Blob;           // 图生图的源图
  outputBlob: Blob;                // 生成图（二进制）
  mimeType: string;
  costUSD?: number;
  tags: string[];
  favorite: boolean;
}

export interface ConversationRecord {
  id: string;
  createdAt: number;
  updatedAt: number;
  title: string;
  model: string;
  messages: Message[];  // role, content, ts, usage
}

export interface PromptTemplate {
  id: string;
  name: string;
  category: 'image' | 'chat';
  content: string;
  variables: string[];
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
```

### 2.3 模型目录
- 拉 `GET https://openrouter.ai/api/v1/models`（免鉴权），TanStack Query 缓存 24h。
- 按能力分类：
  - `text-to-image`：`output_modalities: ['image']` 或 id 包含 `image` 关键字
  - `image-to-image`：上述 + 支持 input image
  - `chat`：文本输入输出
  - `vision`：输入支持 image
- 收藏列表存 Zustand persist（localStorage）。
- 置顶显示：`openai/gpt-5.4-image-2`。

### 2.4 状态管理分片

```
src/stores/
  useAuthStore.ts       // apiKey（localStorage），clearKey
  useModelStore.ts      // selectedModel, favorites[]
  useSettingsStore.ts   // theme=light(锁定), paramsDefaults
  useImageStore.ts      // 当前生成任务状态（进行中、结果），持久化交给 Dexie
  useChatStore.ts       // Phase 2
```

### 2.5 路由结构

```
/                       首页（功能卡片入口）
/image                  文生图（Phase 1）
/image/img2img          图生图（Phase 1）
/image/gallery          画廊（Phase 1）
/chat                   文本对话（Phase 2）
/vision                 视觉理解（Phase 2）
/compare                双模型对比（Phase 3）
/templates              Prompt 模板（Phase 3）
/settings               API Key / 偏好 / 数据导出
```

---

## 3. 分阶段实施（Phased Plan）

### 🚀 Phase 1 — MVP：图像生成（文生图 + 图生图 + 画廊）

1. 项目初始化：`pnpm create vite@latest . --template react-ts`
2. 配置 Tailwind v4、shadcn/ui、路径别名 `@/`
3. 接入 React Router v7、TanStack Query、Zustand、Dexie、`ai` + `@ai-sdk/react` + `@openrouter/ai-sdk-provider`
4. 布局骨架：顶栏（Logo、Key 状态、清除按钮）+ 侧栏（模块入口）+ 内容区
5. `ApiKeyDialog`：首次访问强制输入，存 localStorage
6. `useModels(capability)` hook + `<ModelSelector>`（Command 搜索 + 收藏 + 置顶 `gpt-5.4-image-2`）
7. `lib/openrouter/image.ts`：封装 `POST /api/v1/images/generations` 与 edits 端点
8. **`/image` 文生图页**：
   - 表单：prompt、负向 prompt、size、quality、张数、seed
   - 选中模型、预估成本显示（来自 models 接口 `pricing.image`）
   - 提交 → loading → 渲染结果网格 → 自动存 Dexie
9. **`/image/img2img` 图生图页**：
   - 拖拽/粘贴 上传源图（客户端压缩到合理尺寸）
   - 转 base64 或 multipart 发送（依 OpenRouter 对该模型的要求）
   - 参数：strength、prompt、negative、保留 size
   - 提交 → 结果展示 → 存 Dexie
10. **`/image/gallery` 画廊**：
    - 虚拟滚动的缩略图网格，支持按模型/模式/收藏/标签筛选
    - 单图详情：大图 + 参数 + 再次生成 / 下载 / 收藏 / 删除
    - "以此图为源图生图"快捷入口
11. GitHub Actions workflow：build → gh-pages 部署
12. README + 基础使用说明（中文）

**Phase 1 预估工时**：**24–32 小时**（含图生图 + 画廊）

---

### 🧩 Phase 2 — 文本对话 + 视觉

1. `/chat` 流式对话：`useChat` from `@ai-sdk/react`
2. 对话列表侧栏、重命名、删除、导出（JSON / Markdown）
3. 参数面板：temperature、max_tokens、top_p、system prompt
4. Token 用量 + 成本累计（每条消息的 `usage`）
5. `/vision`：图片上传 + multimodal 模型调用
6. Markdown + 代码高亮（shiki）

**Phase 2 预估工时**：**20–28 小时**

---

### 🌟 Phase 3 — 进阶能力

1. `/compare` 双模型并发对比
2. `/templates` Prompt 模板库（带 `{{var}}` 变量替换）
3. 全量数据导出/导入（JSON，包含 Blob base64）
4. 每日软性预算提醒
5. 键盘快捷键、PWA 外壳

**Phase 3 预估工时**：**24–32 小时**

---

## 4. 文件结构（Project Structure）

```
ai-playground/
├── .github/workflows/deploy.yml       # GitHub Pages 自动部署
├── .gitignore
├── .prettierrc
├── .eslintrc.cjs
├── PLAN.md
├── README.md
├── components.json                    # shadcn
├── index.html
├── package.json
├── pnpm-lock.yaml
├── postcss.config.mjs
├── tailwind.config.ts
├── tsconfig.json
├── vite.config.ts                     # base: '/ai-playground/'
│
├── public/
│   └── favicon.svg
│
└── src/
    ├── main.tsx                       # Providers 注入
    ├── App.tsx                        # Router 根
    ├── index.css                      # Tailwind v4
    │
    ├── routes/
    │   ├── root.tsx                   # Layout
    │   ├── home.tsx
    │   ├── image/
    │   │   ├── text-to-image.tsx
    │   │   ├── image-to-image.tsx
    │   │   └── gallery.tsx
    │   ├── chat.tsx                   # Phase 2
    │   ├── vision.tsx                 # Phase 2
    │   ├── compare.tsx                # Phase 3
    │   ├── templates.tsx              # Phase 3
    │   └── settings.tsx
    │
    ├── components/
    │   ├── ui/                        # shadcn 生成
    │   ├── layout/
    │   │   ├── TopBar.tsx
    │   │   └── SideNav.tsx
    │   ├── auth/ApiKeyDialog.tsx
    │   ├── models/
    │   │   ├── ModelSelector.tsx
    │   │   ├── ModelCard.tsx
    │   │   └── FavoriteStar.tsx
    │   ├── image/
    │   │   ├── GenerateForm.tsx
    │   │   ├── Img2ImgForm.tsx
    │   │   ├── ImageGrid.tsx
    │   │   ├── ImageDetailDrawer.tsx
    │   │   └── ImageUploader.tsx
    │   └── common/
    │       ├── CostBadge.tsx
    │       └── EmptyState.tsx
    │
    ├── lib/
    │   ├── openrouter/
    │   │   ├── client.ts              # 基础 fetch，自动注 Authorization
    │   │   ├── models.ts              # 目录 + 过滤
    │   │   ├── image.ts               # 文生图 / 图生图
    │   │   ├── chat.ts                # Phase 2
    │   │   └── types.ts
    │   ├── db.ts                      # Dexie 定义
    │   ├── cost.ts                    # 价格计算
    │   ├── image-utils.ts             # 压缩、base64、下载
    │   └── utils.ts
    │
    ├── stores/
    │   ├── useAuthStore.ts
    │   ├── useModelStore.ts
    │   ├── useSettingsStore.ts
    │   └── useImageStore.ts
    │
    ├── hooks/
    │   ├── useModels.ts
    │   ├── useImageGeneration.ts
    │   ├── useImageToImage.ts
    │   └── useRequireApiKey.ts
    │
    └── types/
        └── index.ts
```

---

## 5. 风险与缓解（Risks）

| 风险 | 严重度 | 缓解 |
|------|--------|------|
| `openai/gpt-5.4-image-2` 在 OpenRouter 上不存在或命名不同 | 中 | 首次启动时 `/api/v1/models` 校验；若 404 则弹窗提示并列出同类可选模型 |
| localStorage Key 被 XSS 读取 | 中 | 不引入未经审计的第三方脚本；严格 CSP meta；Settings 里放醒目提示 |
| IndexedDB 配额上限（浏览器一般 50MB–数 GB） | 低 | 画廊超阈值自动淘汰旧图/转为 thumb-only；提供一键清理 |
| OpenRouter CORS 某些端点不放通 | 低 | 若遇到，再加一个 Cloudflare Worker 代理（不走 GitHub Pages） |
| 图生图上传大文件卡页面 | 低 | `browser-image-compression` 预压缩到 ≤ 2MB / ≤ 2048px |
| GitHub Pages 的 `base` 路径配置错 | 低 | 在 vite.config.ts 固定 `base: '/ai-playground/'`；路由用相对路径或 `basename` |

---

## 6. 工时（Effort Estimate）

| 阶段 | 工时 | 备注 |
|------|------|------|
| Phase 1（文生图 + 图生图 + 画廊 + 部署） | **24–32h** | MVP |
| Phase 2（对话 + 视觉） | 20–28h | |
| Phase 3（对比 + 模板 + 导出） | 24–32h | |
| **合计** | **68–92h** | 约 2–3 周 |

---

## 7. Phase 1 启动清单（Ready-to-Execute Checklist）

我进入编码阶段后，会按以下顺序执行：

1. ✅ `pnpm create vite@latest . --template react-ts`（当前空目录）
2. ✅ 初始化 git 配置（`.gitignore`、`.editorconfig`）
3. ✅ 安装依赖清单：
   ```
   pnpm add react-router-dom zustand @tanstack/react-query dexie
   pnpm add ai @ai-sdk/react @openrouter/ai-sdk-provider
   pnpm add react-hook-form zod @hookform/resolvers
   pnpm add lucide-react clsx tailwind-merge
   pnpm add browser-image-compression nanoid
   pnpm add -D tailwindcss@next @tailwindcss/vite typescript-eslint prettier
   ```
4. ✅ Tailwind v4 + shadcn/ui 初始化（`zinc` 浅色）
5. ✅ 路由骨架 + Layout + TopBar + SideNav
6. ✅ `useAuthStore` + `ApiKeyDialog`
7. ✅ OpenRouter client + models hook + ModelSelector
8. ✅ Dexie schema + image store
9. ✅ 文生图页面（含成本估算）
10. ✅ 图生图页面（含上传压缩）
11. ✅ 画廊页面
12. ✅ GitHub Actions 部署 workflow
13. ✅ 中文 README

---

## 8. 下一步

**WAITING FOR CONFIRMATION** — 回复以下任一即可：
- ✅ **"开工"** / **"执行 Phase 1"** → 立即开始按清单编码
- 📝 **"修改 X"** → 继续修订
