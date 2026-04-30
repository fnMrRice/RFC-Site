# 开发指南

## 项目结构

```
RFC-Site/
├── main.py                    # 应用启动入口
├── requirements.txt           # Python 依赖（版本锁定）
├── .env.example               # 环境变量模板
├── .gitignore
├── Dockerfile                 # Docker 构建
├── docker-compose.yml         # Docker Compose 编排
├── .agent.md                  # AI Agent 配置文件
├── README.md
│
├── rfc_site/                  # 后端 Python 包
│   ├── __init__.py            # 包信息
│   ├── app.py                 # FastAPI 应用主入口（路由 + 中间件）
│   ├── config.py              # 统一配置管理（环境变量 + .env）
│   ├── db.py                  # SQLite 缓存层（CRUD）
│   ├── fetcher.py             # RFC 内容获取（HTML/TXT 解析）
│   ├── service.py             # 业务逻辑层（缓存策略）
│   └── translator.py          # AI 翻译模块（OpenAI/DeepSeek）
│
├── frontend/                  # 前端静态文件
│   ├── index.html             # 主页面
│   ├── style.css              # 样式表
│   └── script.js              # 前端交互逻辑（SPA）
│
└── data/                      # 运行时数据（自动创建）
    ├── db/
    │   └── rfc_site.sqlite3   # SQLite 数据库
    └── logs/
        └── rfc_site.log       # 日志文件
```

## 环境准备

### 开发环境要求

```bash
# Python 3.10+
python --version

# 创建虚拟环境
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate

# 安装依赖
pip install -r requirements.txt
```

### 配置

```bash
cp .env.example .env
```

最小配置（不需要翻译功能时可以不配 API Key）：

```ini
# 不配置翻译，服务也能正常运行（只是无翻译功能）
# OPENAI_API_KEY=sk-xxx
```

## 开发工作流

### 启动开发服务器

```bash
# 方式一：使用 main.py（热重载默认开启）
python main.py

# 方式二：直接 uvicorn（热重载需手动加 --reload）
uvicorn rfc_site.app:app --host 127.0.0.1 --port 8000 --reload
```

访问：
- 前端页面：http://localhost:8000
- API 文档：http://localhost:8000/docs
- 健康检查：http://localhost:8000/api/health

### 测试查询

```bash
# 查询 RFC 7233
curl http://localhost:8000/api/rfc/7233?translate=false | python -m json.tool

# 查询纯文本格式
curl http://localhost:8000/api/rfc/2616?format=text

# URL 参数跳转
# 浏览器访问 http://localhost:8000/?rfc=7233
# 或 http://localhost:8000/?rfc-number=7233
```

## 代码规范

### 后端

- Python 编码风格遵循 PEP 8
- 日志使用 `logging` 模块，通过 `logger = logging.getLogger(__name__)` 获取
- 类型提示：函数参数和返回值需要标注类型
- 异常处理：业务异常使用 `ValueError` 抛出，`app.py` 全局捕获转为 HTTP 异常
- SQLite 操作使用 `contextlib.closing` 确保连接释放

### 前端

- JS 使用 IIFE 隔离作用域（`(function() { "use strict"; ... })()`）
- 事件绑定优先使用事件委托（`e.target.closest()`）
- URL 参数操作使用 `URLSearchParams` + `history.replaceState`
- 异步操作使用 `async/await`，错误统一捕获展示

### 数据库

- 使用 SQLite 单文件，无需额外服务
- 表结构变更需更新 `init_db()` 和 `docs/database.md`
- 元数据以 JSON 格式存储在 `meta_json` 字段（便于扩展而无需改表结构）

## 构建与部署

### Docker 构建

```bash
docker build -t rfc-site .
docker compose up -d
```

详见 `deployment.md`。

## 常见问题

### Q: 翻译功能需要什么配置？

翻译依赖 AI API（OpenAI 或 DeepSeek），需要：
1. 配置 `TRANSLATOR_PROVIDER=openai`（或 `deepseek`）
2. 填写对应的 `API_KEY`
3. 如需代理，配置 `OPENAI_BASE_URL`

### Q: 数据库在哪里？

默认路径 `data/db/rfc_site.sqlite3`，可通过 `RFC_DB_PATH` 环境变量修改。

### Q: 如何清空缓存？

删除数据库文件即可清除所有缓存：

```bash
rm data/db/rfc_site.sqlite3    # 或
del data\db\rfc_site.sqlite3   # Windows
```

服务重启后会自动重建数据库。

### Q: Docker 卷中如何查看日志？

```bash
docker compose logs -f
# 或进入容器
docker exec -it rfc-site bash
cat app/data/logs/rfc_site.log
```
