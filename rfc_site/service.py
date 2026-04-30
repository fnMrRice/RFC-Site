"""
RFC 业务逻辑层
处理缓存策略和内容调度
"""

import logging

from . import db, fetcher, translator

logger = logging.getLogger(__name__)


def get_rfc_content(rfc_number: str, translate: bool = False):
    """
    获取 RFC 内容（带缓存逻辑）

    参数:
        rfc_number: RFC 编号
        translate: 是否返回中文翻译

    返回:
        dict: {"content": str, "meta": dict, "pages": [...], "toc": [...], ...}
    """
    rfc_number = rfc_number.strip().lstrip("rfcRFC ")
    if not rfc_number.isdigit():
        raise ValueError(f"无效的 RFC 编号: {rfc_number}")

    logger.info("查询 RFC %s (translate=%s)", rfc_number, translate)

    # 1. 查缓存
    cached = db.get_rfc(rfc_number)
    if cached:
        logger.info("RFC %s 缓存命中", rfc_number)

        result = {
            "rfc_number": rfc_number,
            "content": cached["content"],
            "meta": cached["meta"],
            "pages": cached["pages"],
            "toc": cached["toc"],
            "title": cached["title"],
            "status": cached["status"],
            "publication_date": cached["publication_date"],
            "authors": cached["authors"],
            "doi": cached["doi"],
            "from_cache": True,
        }

        if translate:
            if cached["translation"]:
                logger.info("RFC %s 翻译缓存命中", rfc_number)
                result["content"] = cached["translation"]
                result["translated"] = True
            else:
                logger.info("RFC %s 需要翻译", rfc_number)
                translation = translator.translate_text(cached["content"])
                db.update_translation(rfc_number, translation)
                result["content"] = translation
                result["translated"] = True
        else:
            result["translated"] = False

        return result

    # 2. 无缓存，联网获取
    logger.info("RFC %s 缓存未命中，正在联网获取", rfc_number)
    rfc_result = fetcher.fetch_rfc_html(rfc_number)

    if not rfc_result.content or not rfc_result.content.strip():
        raise Exception(f"获取 RFC {rfc_number} 内容为空")

    # 保存到缓存（含分页和目录）
    db.save_rfc(
        rfc_number, rfc_result.content,
        meta=rfc_result.meta,
        pages=rfc_result.pages,
        toc=rfc_result.toc,
    )

    result = {
        "rfc_number": rfc_number,
        "content": rfc_result.content,
        "pages": rfc_result.pages,
        "toc": rfc_result.toc,
        "meta": rfc_result.meta.to_dict(),
        "title": rfc_result.meta.title,
        "status": rfc_result.meta.status,
        "publication_date": rfc_result.meta.publication_date,
        "authors": ", ".join(rfc_result.meta.authors),
        "doi": rfc_result.meta.doi,
        "from_cache": False,
    }

    # 3. 需要翻译
    if translate:
        logger.info("正在翻译 RFC %s ...", rfc_number)
        translation = translator.translate_text(rfc_result.content)
        db.update_translation(rfc_number, translation)
        result["content"] = translation
        result["translated"] = True
    else:
        result["translated"] = False

    return result
