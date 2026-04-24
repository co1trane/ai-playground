# AI Playground

一个基于 [OpenRouter](https://openrouter.ai) 的浏览器 AI 试验台，**Phase 1 聚焦图像生成**（文生图 / 图生图 / 画廊），支持从 OpenRouter 的全量模型目录中自选模型。

> 用户在页面上输入自己的 OpenRouter API Key，所有请求都由浏览器直接发往 OpenRouter —— 无需后端服务，可以直接静态托管在 GitHub Pages。

## ✨ 功能

- 🔑 **本地 API Key** — Key 保存在浏览器 localStorage，不会上传到任何第三方服务器
- 🎨 **文生图** — 自由 prompt、多尺寸、自定义 seed、批量生成
- 🖌 **图生图** — 拖拽/粘贴上传源图，自动压缩，可调改动强度
- 🖼 **本地画廊** — 所有生成记录存储在 IndexedDB（Dexie），支持筛选、收藏、下载、删除
- 🧭 **模型选择器** — 拉取 OpenRouter 全量模型目录，按能力过滤、搜索、收藏，默认置顶 `openai/gpt-5.4-image-2`
- 💵 **成本预估** — 从模型 `pricing` 字段读取单价，实时展示预估花费
- 🎯 **纯前端 SPA** — Vite + React 19 + TypeScript，可部署到 GitHub Pages / Cloudflare Pages / 本地

## 🧰 技术栈

| 分层 | 选型 |
|------|------|
| 框架 | Vite 6 · React 19 · TypeScript |
| 路由 | React Router v7（HashRouter，兼容 GitHub Pages） |
| UI | Tailwind CSS v4 · shadcn/ui（浅色 zinc） |
| 状态 | Zustand（persist/localStorage）· TanStack Query |
| 持久化 | Dexie 4（IndexedDB）|
| AI | `ai` + `@ai-sdk/react` + `@openrouter/ai-sdk-provider` |
| 其他 | react-hook-form + zod · browser-image-compression · sonner · lucide-react |

## 🚀 本地运行

需要 Node 20+ 和 pnpm 10+。

```bash
pnpm install
pnpm dev
```

打开 http://localhost:5173 ，首次进入会弹窗要求你填写 OpenRouter API Key（在 https://openrouter.ai/keys 创建）。

## 📦 生产构建

```bash
pnpm build      # 产物在 dist/
pnpm preview    # 预览构建产物
```

## ☁️ 部署到 GitHub Pages

本仓库已预置 `.github/workflows/deploy.yml`：

1. 在 GitHub 仓库 **Settings → Pages** 里把 **Source** 改为 **GitHub Actions**。
2. 推送到 `main` 分支触发工作流。
3. 部署完成后访问 `https://<your-name>.github.io/ai-playground/`。

`vite.config.ts` 已经把生产 `base` 设为 `/ai-playground/`，如果你改了仓库名，同步修改即可。

## 🗂 目录结构

```
src/
├── routes/                # 页面
│   ├── root.tsx           # 应用布局
│   ├── home.tsx
│   ├── image/
│   │   ├── text-to-image.tsx
│   │   ├── image-to-image.tsx
│   │   └── gallery.tsx
│   └── settings.tsx
├── components/
│   ├── ui/                # shadcn 原子组件
│   ├── layout/            # SideNav / TopBar
│   ├── auth/              # ApiKeyDialog
│   └── models/            # ModelSelector
├── lib/
│   ├── openrouter/        # OpenRouter 客户端 + 类型 + 模型过滤
│   ├── db.ts              # Dexie schema
│   └── utils.ts
├── stores/                # Zustand stores
├── hooks/                 # useModels / useRequireApiKey
├── App.tsx
└── main.tsx
```

## 🔐 安全提示

- 所有 Key、画廊数据都存在**当前浏览器**的 localStorage / IndexedDB 中。清除浏览器数据会全部丢失。
- 浏览器直连 OpenRouter 意味着任何能执行 JS 的第三方脚本都可能读到 Key。不要在本应用引入来路不明的浏览器扩展 / 注入脚本。
- 生产环境如果担心 Key 泄露，建议为 OpenRouter Key 设定用量上限（在 OpenRouter 后台）。

## 🗺 规划

当前已完成 Phase 1（图像生成）。后续规划见 [`PLAN.md`](./PLAN.md)：

- **Phase 2**：文本对话（流式 `useChat`） + 视觉（多模态）
- **Phase 3**：双模型对比 / Prompt 模板 / 数据导入导出 / PWA

## 📄 License

MIT
