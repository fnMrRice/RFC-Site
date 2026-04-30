# 数据库结构说明

## 概述

使用 SQLite 单文件数据库，路径由 `RFC_DB_PATH` 环境变量配置，默认为 `data/db/rfc_site.sqlite3`。

## 表结构

### rfc 表

RFC 文档缓存主表。

```sql
CREATE TABLE IF NOT EXISTS rfc (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    rfc_number      TEXT UNIQUE NOT NULL,      -- RFC 编号（如 "2616"）
    title           TEXT DEFAULT '',            -- 文档标题
    authors         TEXT DEFAULT '',            -- 作者（逗号分隔）
    publication_date TEXT DEFAULT '',           -- 发布日期
    status          TEXT DEFAULT '',            -- 文档状态（如 "Standard"）
    doi             TEXT DEFAULT '',            -- DOI 标识符
    meta_json       TEXT DEFAULT '{}',          -- 元数据 JSON（关联 RFC、Errata 等）
    content         TEXT NOT NULL,              -- 文档正文（纯文本）
    translation     TEXT,                       -- AI 翻译结果（可选）
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 索引

```sql
CREATE INDEX IF NOT EXISTS idx_rfc_number ON rfc(rfc_number);
```

## meta_json 字段格式

`meta_json` 存储 JSON 字符串，包含完整的元数据结构：

```json
{
    "number": "7233",
    "title": "Hypertext Transfer Protocol (HTTP/1.1): Range Requests",
    "authors": ["R. Fielding", "Y. Lafon", "J. Reschke"],
    "publication_date": "2014-06",
    "status": "Proposed Standard",
    "doi": "10.17487/RFC7233",
    "obsoletes": [2616],
    "obsoleted_by": [],
    "updates": [],
    "updated_by": [],
    "has_errata": true,
    "category": "Standards Track"
}
```

### 字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `number` | string | RFC 编号 |
| `title` | string | 文档标题 |
| `authors` | string[] | 作者列表 |
| `publication_date` | string | 发布日期 |
| `status` | string | 文档状态（Standard / Draft Standard / Proposed Standard / Best Current Practice / Informational / Experimental / Historic / Unknown） |
| `doi` | string | DOI 标识符 |
| `obsoletes` | int[] | 该文档废弃的 RFC 编号列表 |
| `obsoleted_by` | int[] | 废弃该文档的 RFC 编号列表 |
| `updates` | int[] | 该文档更新的 RFC 编号列表 |
| `updated_by` | int[] | 更新该文档的 RFC 编号列表 |
| `has_errata` | bool | 是否存在勘误 |
| `category` | string | 文档类别（如 "Standards Track"） |

## 缓存策略

### 查询逻辑（service.py）

```
get_rfc_content(rfc_number, translate=False):
  1. db.get_rfc(rfc_number) → 查缓存
     ├─ 命中:
     │   ├─ 不需要翻译 → 直接返回 content
     │   └─ 需要翻译 → 检查 translation 字段
     │       ├─ translation 不为空 → 返回翻译
     │       └─ translation 为空 → 调用 AI 翻译并保存
     └─ 未命中:
         ├─ fetcher.fetch_rfc_html() → 网络获取
         ├─ db.save_rfc() → 写入缓存
         └─ 需要翻译 → AI 翻译 → db.update_translation()
```

### 更新逻辑

`save_rfc()` 使用 `INSERT ... ON CONFLICT DO UPDATE`：
- 已存在记录则更新 `content` 和元数据
- `translation` 字段使用 `COALESCE`：新的翻译写入，旧的不覆盖
- `updated_at` 自动更新

## 数据目录结构

```
data/
├── db/
│   └── rfc_site.sqlite3    # SQLite 数据库文件
├── logs/
│   └── rfc_site.log        # 日志文件（自动轮转，10MB/个，保留 5 个备份）
└── .gitkeep
```
