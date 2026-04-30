# RFC-Site 系统架构

## 概述

RFC-Site 是一个用于查询、缓存和翻译 Internet RFC 标准文档的 Web 服务。用户输入 RFC 编号，系统自动从 [RFC Editor](https://www.rfc-editor.org/) 获取文档内容，缓存到本地 SQLite，并可选择通过 AI 翻译为中文展示。

## 架构图

```
┌──────────────────────────────────────────────────────────┐
│                      浏览器                               │
│              (SPA: index.html + script.js)                │
└──────────────┬───────────────────────────┬───────────────┘
               │                           │
               │ GET /          │ GET /api/rfc/{num}
               │ (静态文件)     │ (JSON API)
               ▼                           ▼
┌──────────────────────────────────────────────────────────┐
│                    FastAPI (app.py)                       │
│      路由分发 · CORS · 异常处理 · 健康检查                │
└──────┬─────────────────────────────────────┬─────────────┘
       │                                     │
       ▼                                     ▼
┌──────────────┐              ┌───────────────────────────┐
│   前端静态    │              │      service.py            │
│   文件服务    │              │   业务逻辑层（缓存策略）     │
│  StaticFiles  │              └──────┬──────────┬─────────┘
└──────────────┘                      │          │
                                     ▼          ▼
                          ┌────────────┐  ┌──────────┐
                          │  db.py     │  │ fetcher  │
                          │ SQLite 缓存 │  │ .py      │
                          └────────────┘  │ 网络获取  │
                                          └────┬─────┘
                                               │
                                               ▼
                                    ┌──────────────────┐
                                    │  translator.py    │
                                    │ AI 翻译 (OpenAI/  │
                                    │ DeepSeek)        │
                                    └──────────────────┘
```

## 分层说明

### 1. 前端层（frontend/）

| 文件 | 功能 |
|------|------|
| `index.html` | 主页面结构，表单、结果展示、元数据栏 |
| `script.js` | 全部交互逻辑（IIFE 模式隔离作用域） |
| `style.css` | 响应式样式，包含 CSS 变量 |

前端采用 **SPA 模式**，所有查询通过 `fetch` API 异步完成：
- 输入 RFC 编号 → 表单提交 → `GET /api/rfc/{num}`
- URL 参数 `?rfc=2616&translate=1` 支持直接链接跳转
- 结果中的 RFC 引用自动转为可点击链接
- 支持复制、下载、清除等操作

### 2. API 层（rfc_site/app.py）

FastAPI 应用，包含：

- **CORS 中间件**：允许跨域
- **全局异常处理**：统一错误格式
- **API 路由**：
  - `GET /api/rfc/{rfc_number}` — 查询 RFC 内容
  - `GET /api/health` — 健康检查
  - `GET /` — 前端页面（StaticFiles 挂载）
- **兼容路由**：`GET /rfc/{rfc_number}`、`GET /health`

### 3. 业务逻辑层（rfc_site/service.py）

`get_rfc_content()` 实现缓存策略：

```
1. 检查 SQLite 缓存 → 命中则直接返回
2. 缓存未命中 → 从 RFC Editor 网络获取
3. 需要翻译 → 调用 AI 翻译 API
4. 返回完整结果（含元数据）
```

### 4. 数据获取层（rfc_site/fetcher.py）

从 RFC Editor 获取 HTML 页面，提取：
- 元数据（标题、作者、日期、状态、DOI、关联 RFC）
- 纯文本内容（合并所有 `<pre>` 标签，支持多页面格式）
- 备用源：HTML 失败则回退到 TXT 源

### 5. 缓存层（rfc_site/db.py）

SQLite 数据库，使用 `contextlib.closing` 管理连接，支持：
- 自动建表建索引
- 按 RFC 编号查询
- 插入/更新（UPSERT）
- 单独更新翻译字段

### 6. 翻译层（rfc_site/translator.py）

AI 翻译模块，通过配置切换后端：
- OpenAI（默认，使用 `gpt-4o-mini`）
- DeepSeek（使用 `deepseek-chat`）

客户端采用延迟加载（`_get_client()`），翻译使用 system prompt 约束格式。

## 数据流

```
用户输入 RFC 编号 → 浏览器 fetch API
  → FastAPI /api/rfc/{num}
    → service.get_rfc_content()
      → db.get_rfc() 查缓存
        └─ 命中 → 返回（如需翻译查 translation 字段）
        └─ 未命中 → fetcher.fetch_rfc_html() 网络获取
          → db.save_rfc() 写入缓存
          → 如需翻译 → translator.translate_text()
            → db.update_translation() 保存翻译
      → 返回 JSON → 前端渲染
```

## 技术栈

| 组件 | 技术 |
|------|------|
| Web 框架 | FastAPI + Uvicorn |
| 数据库 | SQLite 3 |
| HTTP 客户端 | requests |
| HTML 解析 | BeautifulSoup 4 |
| AI 翻译 | OpenAI SDK（兼容 DeepSeek） |
| 前端 | 原生 JS + CSS（无框架） |
| 部署 | Docker + Docker Compose |
| 配置 | 环境变量 / .env 文件 |
