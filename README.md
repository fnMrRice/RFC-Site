# RFC-Site 📄

RFC 标准查询与翻译 Web 服务。输入 RFC 编号，自动获取标准内容，缓存到 SQLite，并支持 AI 翻译（OpenAI / DeepSeek）。

## 功能特性

- 🔍 **RFC 查询** — 输入编号即可获取 RFC 标准原文，支持 URL 参数 `?rfc=7233` 直达
- 📄 **分页阅读** — 自动分页，正文 RFC 引用（如 `[RFC7233]`）可点击跳转
- 🌐 **AI 翻译** — 支持 OpenAI / DeepSeek 自动翻译为中文
- ⚡ **本地缓存** — SQLite 缓存已查询的 RFC，加速重复访问
- 📋 **元数据展示** — 状态、作者、日期、Obsoletes/Updates 关系行独立展示，带悬浮提示
- 🖥️ **Web 界面** — 简洁美观的前端，支持复制 / 下载
- 🐳 **Docker 支持** — 一键容器化部署

## 快速开始

### 1. 使用 venv 本地运行

```bash
# 创建虚拟环境（如果还没有）
python -m venv .venv

# Windows
.venv\Scripts\activate
# macOS/Linux
# source .venv/bin/activate

# 安装依赖
pip install -r requirements.txt

# 复制环境变量配置
cp .env.example .env
# 编辑 .env 填入 API Key

# 启动服务
python main.py
```

打开 http://localhost:8000 即可使用。

### 2. 使用 Docker

```bash
# 复制配置
cp .env.example .env
# 编辑 .env 填入 API Key

# 启动
docker compose up -d

# 查看日志
docker compose logs -f
```

### 3. 仅 API 调用

无需前端，直接请求 API：

```bash
# 获取 RFC 原文
curl "http://localhost:8000/api/rfc/2616"

# 获取中文翻译
curl "http://localhost:8000/api/rfc/2616?translate=true"

# 健康检查
curl "http://localhost:8000/api/health"
```

## API 文档

| 路由 | 说明 |
|------|------|
| `GET /api/rfc/{number}` | 获取 RFC 内容，可选 `?translate=true`、`?format=text` |
| `GET /api/health` | 健康检查 |
| `GET /docs` | Swagger 交互式文档 |
| `GET /redoc` | ReDoc 文档 |

### API 响应结构

```json
{
  "title": "RFC 7233 — Hypertext Transfer Protocol (HTTP/1.1): ...",
  "content": "Internet Engineering Task Force (IETF)...",
  "pages": ["第0页(元数据+TOC)...", "第1页...", ...],
  "toc": [{"label": "1. Introduction", "page": 4, "page_index": 1}, ...],
  "meta": {
    "number": "7233",
    "title": "Hypertext Transfer Protocol (HTTP/1.1): Range Requests",
    "authors": ["R. Fielding, Ed."],
    "publication_date": "2014-06",
    "status": "Proposed Standard",
    "obsoletes": [2616],
    "obsoleted_by": [],
    "updates": [],
    "updated_by": [7234, 7238]
  }
}
```

## 配置

通过 `.env` 文件或环境变量配置：

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `HOST` | `0.0.0.0` | 监听地址 |
| `PORT` | `8000` | 监听端口 |
| `TRANSLATOR_PROVIDER` | `openai` | 翻译后端: `openai` 或 `deepseek` |
| `OPENAI_API_KEY` | — | OpenAI API Key |
| `OPENAI_MODEL` | `gpt-4o-mini` | OpenAI 模型 |
| `DEEPSEEK_API_KEY` | — | DeepSeek API Key |
| `DEEPSEEK_MODEL` | `deepseek-chat` | DeepSeek 模型 |
| `LOG_LEVEL` | `INFO` | 日志级别 |

完整配置见 [.env.example](.env.example)。

## 项目结构

```
RFC-Site/
├── main.py              # 启动入口
│
├── tests/               # 自动化测试
│   └── test_api.py      # API 集成测试（覆盖正常查询/大文档/错误处理）
│
├── rfc_site/            # 后端模块
│   ├── app.py           # FastAPI 应用
│   ├── config.py        # 配置管理
│   ├── db.py            # 数据库缓存
│   ├── fetcher.py       # RFC 内容获取（HTML/TXT 解析 + 元数据提取 + 分页）
│   ├── service.py       # 业务逻辑
│   └── translator.py    # AI 翻译
│
├── frontend/            # 前端页面
│   ├── index.html
│   ├── style.css
│   └── script.js
│
├── docs/                # 项目文档
│   ├── architecture.md
│   ├── database.md
│   ├── api.md
│   ├── deployment.md
│   └── development.md
│
├── data/
│   ├── db/              # SQLite 数据库
│   └── logs/            # 日志文件
│
├── Dockerfile
├── docker-compose.yml
└── requirements.txt
```

## 技术栈

- **后端**: Python / FastAPI / SQLite / BeautifulSoup
- **前端**: HTML / CSS / JavaScript（原生，无框架，IIFE 隔离模式）
- **AI**: OpenAI API / DeepSeek API
- **部署**: Docker / Docker Compose
