# API 接口文档

## 基础 URL

- 开发环境：`http://localhost:8000`
- 生产环境：按部署配置

## 接口列表

### 1. 查询 RFC 内容

```
GET /api/rfc/{rfc_number}
```

**路径参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `rfc_number` | string | 是 | RFC 编号，如 `2616`、`7233` |

**查询参数：**

| 参数 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `translate` | boolean | `false` | 是否返回 AI 中文翻译 |
| `format` | string | `json` | 返回格式：`json`（完整信息）、`text`（纯文本） |

**成功响应（format=json）：**

```json
{
    "rfc_number": "7233",
    "content": "...RFC 文档正文内容...",
    "meta": {
        "number": "7233",
        "title": "Hypertext Transfer Protocol (HTTP/1.1): Range Requests",
        "authors": ["R. Fielding", "Y. Lafon", "J. Reschke"],
        "publication_date": "2014-06",
        "status": "Proposed Standard",
        "doi": "10.17487/RFC7233",
        "obsoletes": [],
        "obsoleted_by": [],
        "updates": [2616],
        "updated_by": [7234, 7235, 7538, 8615],
        "has_errata": false,
        "category": "Standards Track"
    },
    "title": "Hypertext Transfer Protocol (HTTP/1.1): Range Requests",
    "status": "Proposed Standard",
    "publication_date": "2014-06",
    "authors": "R. Fielding, Y. Lafon, J. Reschke",
    "doi": "10.17487/RFC7233",
    "from_cache": true,
    "translated": false
}
```

**字段说明：**

| 字段 | 说明 |
|------|------|
| `rfc_number` | RFC 编号 |
| `content` | 文档正文（纯文本），translate=true 时为中文翻译 |
| `meta` | 完整元数据（参见 database.md） |
| `title` | 文档标题 |
| `status` | 文档状态 |
| `publication_date` | 发布日期 |
| `authors` | 作者（逗号分隔） |
| `doi` | DOI 标识符 |
| `from_cache` | 是否来自缓存 |
| `translated` | 内容是否已翻译 |

**错误响应：**

```json
{
    "detail": "无效的 RFC 编号: abc"
}
```

HTTP 状态码：

| 状态码 | 说明 |
|--------|------|
| 200 | 成功 |
| 400 | 参数错误（如非数字编号） |
| 404 | RFC 不存在（所有数据源均不可用） |
| 500 | 服务器内部错误（网络异常、翻译失败等） |

---

### 2. 健康检查

```
GET /api/health
```

**成功响应：**

```json
{
    "status": "ok",
    "version": "2.0.0",
    "translator": "openai"
}
```

---

### 3. 兼容路由

```
GET /rfc/{rfc_number}          # 同 /api/rfc/{rfc_number}
GET /health                     # 同 /api/health
```

---

## 交互式文档

FastAPI 自动生成：

- Swagger UI：`/docs`
- ReDoc：`/redoc`

---

## 前端链接跳转

元数据栏和正文内容中的 RFC 引用（如 `RFC 7233`）自动变为可点击链接，格式为：

```
/?rfc={rfc_number}
/?rfc-number={rfc_number}
/?rfc=7233&translate=1
```

支持 `rfc` 和 `rfc-number` 两种参数名，`translate=1` 开启翻译。
