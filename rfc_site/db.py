"""
SQLite 数据库缓存层
"""

import json
import sqlite3
import logging
from contextlib import closing

from . import config
from .fetcher import RFCMetaData

logger = logging.getLogger(__name__)


def init_db():
    """初始化数据库，创建表结构"""
    with closing(sqlite3.connect(config.DB_PATH)) as conn:
        c = conn.cursor()
        c.execute("""
            CREATE TABLE IF NOT EXISTS rfc (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                rfc_number TEXT UNIQUE NOT NULL,
                title TEXT DEFAULT '',
                authors TEXT DEFAULT '',
                publication_date TEXT DEFAULT '',
                status TEXT DEFAULT '',
                doi TEXT DEFAULT '',
                meta_json TEXT DEFAULT '{}',
                content TEXT NOT NULL,
                translation TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        # 创建索引加速查询
        c.execute("""
            CREATE INDEX IF NOT EXISTS idx_rfc_number ON rfc(rfc_number)
        """)
        conn.commit()
    logger.info("数据库初始化完成: %s", config.DB_PATH)


def get_rfc(rfc_number):
    """查询缓存的 RFC 内容"""
    with closing(sqlite3.connect(config.DB_PATH)) as conn:
        conn.row_factory = sqlite3.Row
        c = conn.cursor()
        c.execute(
            """SELECT content, translation, meta_json, title, status,
               publication_date, authors, doi
               FROM rfc WHERE rfc_number=?""",
            (rfc_number,),
        )
        row = c.fetchone()
        if row:
            meta = {}
            try:
                meta = json.loads(row["meta_json"] or "{}")
            except json.JSONDecodeError:
                pass
            return {
                "content": row["content"],
                "translation": row["translation"],
                "meta": meta,
                "title": row["title"] or "",
                "status": row["status"] or "",
                "publication_date": row["publication_date"] or "",
                "authors": row["authors"] or "",
                "doi": row["doi"] or "",
            }
        return None


def save_rfc(rfc_number, content, meta=None, translation=None):
    """保存 RFC 内容到缓存"""
    meta = meta or RFCMetaData()
    meta_json = json.dumps(meta.to_dict(), ensure_ascii=False)

    with closing(sqlite3.connect(config.DB_PATH)) as conn:
        c = conn.cursor()
        c.execute(
            """
            INSERT INTO rfc (
                rfc_number, content, translation,
                title, authors, publication_date, status, doi, meta_json,
                updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(rfc_number) DO UPDATE SET
                content=excluded.content,
                translation=COALESCE(excluded.translation, rfc.translation),
                title=excluded.title,
                authors=excluded.authors,
                publication_date=excluded.publication_date,
                status=excluded.status,
                doi=excluded.doi,
                meta_json=excluded.meta_json,
                updated_at=CURRENT_TIMESTAMP
            """,
            (
                rfc_number, content, translation,
                meta.title, ", ".join(meta.authors),
                meta.publication_date, meta.status, meta.doi,
                meta_json,
            ),
        )
        conn.commit()
    logger.debug("RFC %s 已缓存", rfc_number)


def update_translation(rfc_number, translation):
    """更新 RFC 翻译内容"""
    with closing(sqlite3.connect(config.DB_PATH)) as conn:
        c = conn.cursor()
        c.execute(
            """
            UPDATE rfc
            SET translation=?, updated_at=CURRENT_TIMESTAMP
            WHERE rfc_number=?
            """,
            (translation, rfc_number),
        )
        conn.commit()
    logger.debug("RFC %s 翻译已更新", rfc_number)
