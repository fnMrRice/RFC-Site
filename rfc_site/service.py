"""
RFC 业务逻辑层
处理缓存策略和内容调度
"""

import logging

from . import db, fetcher, translator

logger = logging.getLogger(__name__)


def get_rfc_content(rfc_number: str, translate: bool = False) -> str:
    """
    获取 RFC 内容（带缓存逻辑）

    1. 查询本地缓存
    2. 缓存命中且需要翻译 → 返回翻译/触发翻译
    3. 缓存未命中 → 联网获取并缓存
    4. 需要翻译 → 调用 AI 翻译并缓存翻译结果

    参数:
        rfc_number: RFC 编号
        translate: 是否返回中文翻译

    返回:
        RFC 文本内容（原文或翻译）
    """
    rfc_number = rfc_number.strip().lstrip("rfcRFC ")
    if not rfc_number.isdigit():
        raise ValueError(f"无效的 RFC 编号: {rfc_number}")

    logger.info("查询 RFC %s (translate=%s)", rfc_number, translate)

    # 1. 查缓存
    cached = db.get_rfc(rfc_number)
    if cached:
        content, translation = cached
        logger.info("RFC %s 缓存命中", rfc_number)
        if translate:
            if translation:
                logger.info("RFC %s 翻译缓存命中", rfc_number)
                return translation
            else:
                logger.info("RFC %s 需要翻译", rfc_number)
                translation = translator.translate_text(content)
                db.update_translation(rfc_number, translation)
                return translation
        return content

    # 2. 无缓存，联网获取
    logger.info("RFC %s 缓存未命中，正在联网获取", rfc_number)
    content = fetcher.fetch_rfc_content(rfc_number)

    if not content or not content.strip():
        raise Exception(f"获取 RFC {rfc_number} 内容为空")

    # 先保存原文
    db.save_rfc(rfc_number, content)

    # 3. 需要翻译
    if translate:
        logger.info("正在翻译 RFC %s ...", rfc_number)
        translation = translator.translate_text(content)
        db.update_translation(rfc_number, translation)
        return translation

    return content
