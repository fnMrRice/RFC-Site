"""
FastAPI 应用主入口
"""

import logging
import logging.handlers
from pathlib import Path

from fastapi import FastAPI, Query, HTTPException
from fastapi.responses import PlainTextResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError

from . import config, db, service

# 配置日志：控制台 + 文件
log_dir = config.ROOT_DIR / "data/logs"
log_dir.mkdir(parents=True, exist_ok=True)

file_handler = logging.handlers.RotatingFileHandler(
    log_dir / "rfc_site.log",
    maxBytes=10 * 1024 * 1024,  # 10MB
    backupCount=5,
    encoding="utf-8",
)
file_handler.setFormatter(logging.Formatter(
    "%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
))

logging.basicConfig(
    level=getattr(logging, config.LOG_LEVEL.upper(), logging.INFO),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
    handlers=[
        logging.StreamHandler(),
        file_handler,
    ],
)

logger = logging.getLogger(__name__)

app = FastAPI(
    title="RFC 标准获取与翻译",
    description="查询 RFC 标准内容，支持 AI 翻译为中文，显示元数据（状态、作者、关联 RFC）",
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS 中间件
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# 启动事件
@app.on_event("startup")
def on_startup():
    db.init_db()
    logger.info("RFC-Site 服务启动完成")


# 全局异常处理
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc):
    return PlainTextResponse(f"参数错误: {exc}", status_code=422)


@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    logger.error("未捕获异常: %s", exc, exc_info=True)
    return PlainTextResponse(str(exc), status_code=500)


# === API 路由 ===

@app.get("/api/rfc/{rfc_number}", response_class=JSONResponse)
def get_rfc(
    rfc_number: str,
    translate: bool = Query(False, description="是否翻译为中文"),
    page: int = Query(-1, ge=-1, description="请求的页码（0-based），-1 表示返回所有页"),
    format: str = Query("json", description="返回格式: json 或 text"),
):
    """
    获取 RFC 内容

    - **rfc_number**: RFC 编号，如 2616
    - **translate**: 是否翻译为中文
    - **page**: 页码（0-based），指定后只返回该页内容，-1 返回所有 pages
    - **format**: 返回格式（json=完整信息含元数据, text=纯文本）
    """
    try:
        result = service.get_rfc_content(rfc_number, translate=translate)

        if format == "text":
            return PlainTextResponse(result["content"])

        # 按页获取：只返回请求的那一页
        pages = result.get("pages", [])
        if page >= 0 and pages:
            if page < len(pages):
                result["page_content"] = pages[page]
                result["page_index"] = page
            else:
                # 页不存在，自动转到首页
                result["page_content"] = pages[0]
                result["page_index"] = 0
                result["page_auto_corrected"] = True
            result["total_pages"] = len(pages)
        elif pages:
            # 前端初次请求，同时返回首页 + 总页数
            result["page_content"] = pages[0]
            result["page_index"] = 0
            result["total_pages"] = len(pages)

        return result

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error("获取 RFC %s 失败: %s", rfc_number, e, exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/health", response_class=JSONResponse)
def health():
    """健康检查接口"""
    return {
        "status": "ok",
        "version": "2.0.0",
        "translator": config.TRANSLATOR_PROVIDER,
    }


# 兼容旧版路由
@app.get("/rfc/{rfc_number}")
def get_rfc_legacy(
    rfc_number: str,
    translate: bool = Query(False, description="是否翻译为中文"),
    format: str = Query("json", description="返回格式"),
):
    return get_rfc(rfc_number, translate=translate, format=format)


@app.get("/health", response_class=JSONResponse)
def health_legacy():
    return health()


# 挂载前端静态文件
frontend_dir = Path(__file__).resolve().parent.parent / "frontend"
if frontend_dir.exists():
    app.mount("/", StaticFiles(directory=str(frontend_dir), html=True), name="frontend")
    logger.info("前端静态文件已挂载: %s", frontend_dir)
else:
    logger.warning("前端目录不存在: %s", frontend_dir)
