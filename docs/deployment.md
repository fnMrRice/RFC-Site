# 部署指南

## 目录

- [Docker 部署](#docker-部署)
- [手动部署](#手动部署)
- [配置说明](#配置说明)
- [健康检查](#健康检查)

---

## Docker 部署

### 前提条件

- Docker Engine >= 20.x
- Docker Compose >= 2.x

### 使用 Docker Compose（推荐）

```bash
# 1. 克隆仓库
git clone <repo-url>
cd RFC-Site

# 2. 创建 .env 配置文件
cp .env.example .env
# 编辑 .env，填入 API Key 等配置

# 3. 启动服务
docker compose up -d

# 4. 查看日志
docker compose logs -f

# 5. 停止服务
docker compose down
```

### 使用 Docker 直接运行

```bash
# 构建镜像
docker build -t rfc-site .

# 运行容器
docker run -d \
    --name rfc-site \
    -p 8000:8000 \
    -v rfc-data:/app/data \
    -e OPENAI_API_KEY=sk-xxx \
    -e TRANSLATOR_PROVIDER=openai \
    rfc-site
```

---

## 手动部署

### 前提条件

- Python >= 3.10
- pip

### 步骤

```bash
# 1. 克隆仓库
git clone <repo-url>
cd RFC-Site

# 2. 创建虚拟环境
python -m venv .venv
source .venv/bin/activate      # Linux/macOS
.venv\Scripts\activate          # Windows

# 3. 安装依赖
pip install -r requirements.txt

# 4. 配置环境变量
cp .env.example .env
# 编辑 .env 填入配置

# 5. 启动服务
python main.py
# 或直接使用 uvicorn
uvicorn rfc_site.app:app --host 0.0.0.0 --port 8000
```

---

## 配置说明

### 环境变量

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `RFC_DB_PATH` | `data/db/rfc_site.sqlite3` | SQLite 数据库路径 |
| `RFC_BASE_URL` | `https://www.rfc-editor.org/rfc/rfc{}.txt` | RFC 数据源 URL（`{}` 会替换为编号） |
| `TRANSLATOR_PROVIDER` | `openai` | 翻译后端：`openai` 或 `deepseek` |
| `OPENAI_API_KEY` | `""` | OpenAI API Key |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | OpenAI API 端点（可配置代理） |
| `OPENAI_MODEL` | `gpt-4o-mini` | OpenAI 模型 |
| `DEEPSEEK_API_KEY` | `""` | DeepSeek API Key |
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com/v1` | DeepSeek API 端点 |
| `DEEPSEEK_MODEL` | `deepseek-chat` | DeepSeek 模型 |
| `TRANSLATE_TEMPERATURE` | `0.3` | 翻译温度参数（越低越精确） |
| `TRANSLATE_MAX_TOKENS` | `4096` | 翻译最大 Token 数 |
| `TRANSLATE_TARGET_LANG` | `zh` | 翻译目标语言代码 |
| `HOST` | `0.0.0.0` | 服务监听地址 |
| `PORT` | `8000` | 服务监听端口 |
| `RELOAD` | `true` | 开发热重载（生产环境建议设为 `false`） |
| `CORS_ORIGINS` | `["*"]` | 允许的 CORS 源（JSON 数组） |
| `LOG_LEVEL` | `INFO` | 日志级别：`DEBUG`/`INFO`/`WARNING`/`ERROR` |

### 配置示例

```bash
# 使用 OpenAI
TRANSLATOR_PROVIDER=openai
OPENAI_API_KEY=sk-your-key-here
OPENAI_MODEL=gpt-4o-mini

# 使用 DeepSeek
TRANSLATOR_PROVIDER=deepseek
DEEPSEEK_API_KEY=sk-your-deepseek-key
DEEPSEEK_MODEL=deepseek-chat
```

---

## 数据持久化

### Docker 部署

数据存储在 Docker 卷 `rfc-data` 中，包含：
- `data/db/rfc_site.sqlite3` — 缓存的 RFC 数据
- `data/logs/rfc_site.log` — 日志文件

如需备份：

```bash
# 备份数据库
docker run --rm -v rfc-data:/data ubuntu tar czf - -C /data . > rfc-backup.tar.gz

# 恢复数据库
docker run --rm -v rfc-data:/data ubuntu tar xzf - -C /data < rfc-backup.tar.gz
```

### 手动部署

数据目录位于项目根目录的 `data/` 文件夹：
- 数据库：`data/db/rfc_site.sqlite3`
- 日志：`data/logs/rfc_site.log`

---

## 健康检查

```bash
# API 健康检查
curl http://localhost:8000/api/health

# 返回示例
{"status":"ok","version":"2.0.0","translator":"openai"}
```

## Nginx 反向代理配置示例

```nginx
server {
    listen 80;
    server_name rfc.example.com;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
