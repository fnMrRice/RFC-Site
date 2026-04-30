"""
AI 翻译模块
支持 OpenAI 和 DeepSeek 两种翻译后端，通过配置切换
"""

import logging

from . import config

logger = logging.getLogger(__name__)


# lazy import to avoid blocking startup if API key missing
_client = None


def _get_client():
    """获取 AI 客户端（延迟加载）"""
    global _client
    if _client is not None:
        return _client

    provider = config.TRANSLATOR_PROVIDER.lower()

    if provider == "deepseek":
        if not config.DEEPSEEK_API_KEY:
            raise ValueError(
                "使用 DeepSeek 翻译但未设置 DEEPSEEK_API_KEY 环境变量"
            )
        from openai import OpenAI as _OpenAI

        _client = _OpenAI(
            api_key=config.DEEPSEEK_API_KEY,
            base_url=config.DEEPSEEK_BASE_URL,
        )
        logger.info("翻译后端: DeepSeek (%s)", config.DEEPSEEK_MODEL)

    else:  # default: openai
        if not config.OPENAI_API_KEY:
            raise ValueError(
                "使用 OpenAI 翻译但未设置 OPENAI_API_KEY 环境变量"
            )
        from openai import OpenAI as _OpenAI

        _client = _OpenAI(
            api_key=config.OPENAI_API_KEY,
            base_url=config.OPENAI_BASE_URL,
        )
        logger.info("翻译后端: OpenAI (%s)", config.OPENAI_MODEL)

    return _client


def translate_text(
    text: str,
    target_lang: str = None,
    model: str = None,
) -> str:
    """
    调用 AI API 翻译文本

    参数:
        text: 要翻译的文本
        target_lang: 目标语言，默认从配置读取
        model: 使用的模型，默认从配置读取

    返回:
        翻译后的文本
    """
    if not text or not text.strip():
        return ""

    target_lang = target_lang or config.TRANSLATE_TARGET_LANG
    provider = config.TRANSLATOR_PROVIDER.lower()

    if provider == "deepseek":
        model = model or config.DEEPSEEK_MODEL
    else:
        model = model or config.OPENAI_MODEL

    client = _get_client()

    system_prompt = (
        f"你是一个专业的 RFC 技术文档翻译助手。"
        f"请将以下 RFC 标准内容翻译为{target_lang}。"
        f"保持技术术语的准确性，保留原文的格式和结构。"
        f"直接返回翻译结果，不要添加任何额外说明。"
    )

    logger.info(
        "正在调用 %s (%s) 翻译，目标语言: %s，文本长度: %d 字符",
        config.TRANSLATOR_PROVIDER,
        model,
        target_lang,
        len(text),
    )

    try:
        response = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": text},
            ],
            max_tokens=config.TRANSLATE_MAX_TOKENS,
            temperature=config.TRANSLATE_TEMPERATURE,
        )
        result = response.choices[0].message.content.strip()
        logger.info(
            "翻译完成，输出长度: %d 字符", len(result)
        )
        return result

    except Exception as e:
        logger.error("翻译 API 调用失败: %s", e)
        raise Exception(f"翻译失败: {e}") from e
