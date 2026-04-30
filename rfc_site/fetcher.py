"""
RFC 内容获取模块
支持从多个源获取 RFC 文本内容
"""

import logging
import requests

from . import config

logger = logging.getLogger(__name__)

# 多个备用源，提高可用性
RFC_SOURCES = [
    config.RFC_BASE_URL,
    "https://www.rfc-editor.org/rfc/rfc{}.txt",
    "https://datatracker.ietf.org/doc/rfc{}/",
    "https://raw.githubusercontent.com/ietf/rfc-index/main/rfc{}.txt",
]

REQUEST_TIMEOUT = 15  # 单次请求超时（秒）
MAX_CONTENT_SIZE = 10 * 1024 * 1024  # 最大接收 10MB


def fetch_rfc_content(rfc_number: str) -> str:
    """
    从多个源获取 RFC 内容

    参数:
        rfc_number: RFC 编号（如 "2616"）

    返回:
        RFC 文本内容

    抛出:
        Exception: 所有源都获取失败
    """
    last_error = None

    for source in RFC_SOURCES:
        url = source.format(rfc_number)
        try:
            logger.info("正在尝试获取 RFC %s 从: %s", rfc_number, url)
            resp = requests.get(
                url,
                timeout=REQUEST_TIMEOUT,
                headers={
                    "User-Agent": "RFC-Site/1.0",
                    "Accept": "text/plain, text/html, */*",
                },
                stream=True,
            )

            if resp.status_code == 200:
                # 限制内容大小
                content_length = resp.headers.get("Content-Length")
                if content_length and int(content_length) > MAX_CONTENT_SIZE:
                    logger.warning(
                        "RFC %s 内容过大 (%s bytes)，跳过此源",
                        rfc_number,
                        content_length,
                    )
                    continue

                content = resp.text
                logger.info(
                    "成功获取 RFC %s (%d bytes) 从: %s",
                    rfc_number,
                    len(content),
                    url,
                )
                return content

            elif resp.status_code == 404:
                logger.warning("RFC %s 在 %s 不存在 (404)", rfc_number, url)
                continue
            else:
                logger.warning(
                    "获取 RFC %s 失败，状态码: %d 从 %s",
                    rfc_number,
                    resp.status_code,
                    url,
                )
                last_error = Exception(
                    f"获取 RFC {rfc_number} 失败，状态码: {resp.status_code}"
                )

        except requests.Timeout:
            logger.warning("请求超时: %s", url)
            last_error = Exception(f"获取 RFC {rfc_number} 超时")

        except requests.ConnectionError as e:
            logger.warning("连接失败: %s - %s", url, e)
            last_error = Exception(f"无法连接到 {url}: {e}")

        except Exception as e:
            logger.warning("获取 RFC %s 异常 (%s): %s", rfc_number, url, e)
            last_error = e

    raise last_error or Exception(f"无法获取 RFC {rfc_number}，所有源均不可用")
