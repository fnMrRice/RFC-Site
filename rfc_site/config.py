"""
统一配置管理模块
支持环境变量和 .env 文件配置
"""

import os
import json
from pathlib import Path

# 项目根目录
ROOT_DIR = Path(__file__).resolve().parent.parent

# 尝试加载 .env 文件（简易版，不依赖 python-dotenv）
_env_file = ROOT_DIR / ".env"
if _env_file.exists():
    with open(_env_file, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, value = line.partition("=")
            key = key.strip()
            value = value.strip().strip("\"'")
            if not os.environ.get(key):
                os.environ.setdefault(key, value)


# === 数据库 ===
DB_PATH = os.getenv("RFC_DB_PATH", str(ROOT_DIR / "data/db/rfc_site.sqlite3"))

# === RFC 数据源 ===
RFC_BASE_URL = os.getenv(
    "RFC_BASE_URL",
    "https://www.rfc-editor.org/rfc/rfc{}.txt",
)

# === AI 翻译配置 ===
TRANSLATOR_PROVIDER = os.getenv("TRANSLATOR_PROVIDER", "openai")  # openai | deepseek

# OpenAI
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
OPENAI_BASE_URL = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

# DeepSeek
DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY", "")
DEEPSEEK_BASE_URL = os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com/v1")
DEEPSEEK_MODEL = os.getenv("DEEPSEEK_MODEL", "deepseek-chat")

# 通用翻译参数
TRANSLATE_TEMPERATURE = float(os.getenv("TRANSLATE_TEMPERATURE", "0.3"))
TRANSLATE_MAX_TOKENS = int(os.getenv("TRANSLATE_MAX_TOKENS", "4096"))
TRANSLATE_TARGET_LANG = os.getenv("TRANSLATE_TARGET_LANG", "zh")

# === 服务配置 ===
HOST = os.getenv("HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", "8000"))
RELOAD = os.getenv("RELOAD", "true").lower() == "true"

# === CORS ===
CORS_ORIGINS = json.loads(os.getenv("CORS_ORIGINS", '["*"]'))

# === 日志 ===
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO")
