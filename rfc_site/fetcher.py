"""
RFC 内容获取模块
从 RFC Editor 获取 HTML 页面，支持元数据提取
"""

import logging
import re
from typing import Optional

import requests
from bs4 import BeautifulSoup

from . import config

logger = logging.getLogger(__name__)

RFC_HTML_URL = "https://www.rfc-editor.org/rfc/rfc{}.html"
# 备用源
RFC_SOURCES = [
    RFC_HTML_URL,
    "https://www.rfc-editor.org/rfc/rfc{}.txt",
]

REQUEST_TIMEOUT = 15

# 已知的 RFC 状态标签
STATUS_LABELS = [
    "STANDARD", "DRAFT STANDARD", "PROPOSED STANDARD",
    "BEST CURRENT PRACTICE", "INFORMATIONAL", "EXPERIMENTAL",
    "HISTORIC", "UNKNOWN",
]


class RFCMetaData:
    """RFC 元数据"""
    def __init__(self):
        self.number: str = ""
        self.title: str = ""
        self.authors: list[str] = []
        self.publication_date: str = ""
        self.status: str = ""
        self.doi: str = ""
        self.obsoletes: list[int] = []       # RFC numbers this one obsoletes
        self.obsoleted_by: list[int] = []    # RFC numbers that obsolete this one
        self.updates: list[int] = []         # RFC numbers this one updates
        self.updated_by: list[int] = []      # RFC numbers that update this one
        self.has_errata: bool = False
        self.category: str = ""

    def to_dict(self) -> dict:
        return {
            "number": self.number,
            "title": self.title,
            "authors": self.authors,
            "publication_date": self.publication_date,
            "status": self.status,
            "doi": self.doi,
            "obsoletes": self.obsoletes,
            "obsoleted_by": self.obsoleted_by,
            "updates": self.updates,
            "updated_by": self.updated_by,
            "has_errata": self.has_errata,
            "category": self.category,
        }


class RfcResult:
    """RFC 完整获取结果"""
    def __init__(self):
        self.meta: RFCMetaData = RFCMetaData()
        self.content: str = ""  # 纯文本内容
        self.html: str = ""     # 原始 HTML
        self.pages: list[str] = []   # 分页后的每页内容
        self.toc: list[dict] = []    # 目录项: [{"label": "1. Introduction", "page": 4}, ...]


def _parse_rfc_number_from_url(href: str) -> Optional[int]:
    """从 URL 中提取 RFC 编号"""
    m = re.search(r'rfc(\d+)', href, re.I)
    if m:
        return int(m.group(1))
    return None


def _extract_meta_from_html(html: str) -> RFCMetaData:
    """从 HTML 中提取 RFC 元数据"""
    meta = RFCMetaData()
    soup = BeautifulSoup(html, "html.parser")

    # 1. 从 <meta> 标签提取基本信息
    for tag in soup.find_all("meta"):
        name = (tag.get("name") or "").lower()
        content = (tag.get("content") or "").strip()

        if name == "citation_title":
            meta.title = content
        elif name == "citation_publication_date":
            meta.publication_date = content
        elif name == "citation_author":
            meta.authors.append(content)
        elif name == "citation_doi":
            meta.doi = content
        elif name == "citation_technical_report_number":
            meta.number = content.replace("rfc", "").strip()

    # 2. 从 <pre> 区域开头的头部提取 Obsoletes / Updates / Category
    pre_tag = soup.find("pre")
    if pre_tag:
        pre_text = pre_tag.get_text()[:3000]

        # Obsoletes: (这个 RFC 废弃了哪些)
        m = re.search(r'Obsoletes:\s*([^\n]+)', pre_text, re.I)
        if m:
            for num_str in re.findall(r'(\d{4,5})', m.group(1)):
                meta.obsoletes.append(int(num_str))

        # Updates: (这个 RFC 更新了哪些)
        m = re.search(r'Updates:\s*([^\n]+)', pre_text, re.I)
        if m:
            for num_str in re.findall(r'(\d{4,5})', m.group(1)):
                meta.updates.append(int(num_str))

        # Category
        m = re.search(r'Category:\s*(.+)', pre_text)
        if m:
            meta.category = m.group(1).strip()

    # 3. 从 body 开头的 docinfo span 区域提取 Obsoleted by / Updated by / Status
    # 这些信息在 <body> 开头的 <span class="pre noprint docinfo"> 中
    body = soup.find("body")
    if body:
        docinfo_spans = body.find_all("span", class_="docinfo")
        for span in docinfo_spans:
            span_text = span.get_text(" ", strip=True)

            # Obsoleted by: 后跟 RFC 链接
            if "Obsoleted by:" in span_text:
                for a_tag in span.find_all("a"):
                    num = _parse_rfc_number_from_url(a_tag.get("href", ""))
                    if num:
                        meta.obsoleted_by.append(num)

            # Updated by: 后跟 RFC 链接
            if "Updated by:" in span_text:
                for a_tag in span.find_all("a"):
                    num = _parse_rfc_number_from_url(a_tag.get("href", ""))
                    if num:
                        meta.updated_by.append(num)

            # Status 和 Errata 在整个 body_html 中搜索
            span_html = str(span)
            for label in STATUS_LABELS:
                if label in span_html.upper():
                    meta.status = label.title()
                    break
            if "Errata Exist" in span_html:
                meta.has_errata = True

    # 如果没有从 docinfo 找到 status，从 category 推断
    if not meta.status:
        if "standards track" in meta.category.lower():
            meta.status = "Standard"
        elif meta.category:
            meta.status = meta.category.split("/")[0].strip()

    return meta


def _extract_toc(all_pres: list) -> list[dict]:
    """
    从 pre 标签中提取目录项
    目录可能跨越多页（如 RFC 2616 的目录在 pre[1]~pre[2]）。
    每行格式如: "   1. Introduction ....................................................4"
    
    每个 <pre> = 1 页，PDF 页号 N → pages[N-1]（0-based）
    返回: [{"label": "1. Introduction", "page": 4, "page_index": 3}, ...]
    """
    if len(all_pres) < 3:
        return []

    # 确定 TOC 起始页：包含 "Table of Contents" 的第一个 pre
    toc_start = None
    for idx, pre in enumerate(all_pres):
        if 'Table of Contents' in pre.get_text():
            toc_start = idx
            break
    if toc_start is None:
        return []

    # 收集所有 TOC 文本（跨页收集直到没有目录项格式的行为止）
    toc_text_parts = []
    for idx in range(toc_start, len(all_pres)):
        text = all_pres[idx].get_text()
        has_toc_item = bool(re.search(
            r'(?:^\s*(?:\d+\.?)+\s+.*?)\.{3,}\s*\d+',
            text, re.MULTILINE
        ))
        toc_text_parts.append(text)
        if not has_toc_item and idx > toc_start:
            break

    toc_text = "\n".join(toc_text_parts)

    toc_items = []
    in_toc = False
    for line in toc_text.split('\n'):
        stripped = line.strip()
        if not stripped:
            continue
        if 'Table of Contents' in stripped:
            in_toc = True
            continue
        if not in_toc:
            continue

        # 匹配 "   N. Section Title ....................................................42"
        m = re.match(r'^(\s*(?:\d+\.?)+\s+.*?)\.{3,}\s*(\d+)$', stripped)
        if m:
            label = m.group(1).rstrip()
            page_num = int(m.group(2))
            # PDF 页号 N → pages[N-1]
            page_index = max(0, page_num - 1)
            toc_items.append({"label": label, "page": page_num, "page_index": page_index})

        # 匹配 Appendix / Index 等
        elif re.match(r'^\s*(Appendix|Index|Contributors|Acknowledgements)', stripped, re.I):
            m2 = re.search(r'\.{3,}\s*(\d+)$', stripped)
            if m2:
                label = stripped.rsplit('.', 1)[0].rstrip('. ')
                page_num = int(m2.group(1))
                page_index = max(0, page_num - 1)
                toc_items.append({"label": label, "page": page_num, "page_index": page_index})

    return toc_items


def _clean_page_header_footer(txt: str, is_first_page: bool = False) -> str:
    """
    清理单页内容中的页眉和页脚。
    
    页眉: "RFC NNNN Title Date" 运行头
    页脚: "Author, et al.             Status                    [Page N]"
    
         is_first_page: 第0页（元数据页）不做页眉清理
    """
    lines = txt.split('\n')
    cleaned = []

    # 页脚正则：匹配包含 [Page N] 的页脚行
    footer_pattern = re.compile(r'\[Page\s+\d+\]')

    for line in lines:
        stripped = line.strip()

        # --- 页眉清理（仅非首页） ---
        if not is_first_page:
            # "RFC NNNN  Title  Date" 运行头
            if re.match(r'^RFC \s*\d+\s+\S', line) and len(stripped) < 80:
                # 如果这一行是纯页眉（只有 RFC 编号、标题和日期），跳过
                is_header = True
                # 但保留包含 "Table of Contents" 的那一行（属于目录页）
                if 'Table of Contents' in stripped:
                    is_header = False
                if is_header:
                    continue

        # --- 页脚清理 ---
        if footer_pattern.search(stripped):
            # 这行是 "[Page N]" 页脚行
            continue

        cleaned.append(line)

    # 去掉首尾空行
    while cleaned and cleaned[-1].strip() == '':
        cleaned.pop()
    while cleaned and cleaned[0].strip() == '':
        cleaned.pop(0)

    return "\n".join(cleaned)


def _extract_pages(all_pres: list, toc: list[dict]) -> list[str]:
    """
    将 pre 标签分为多页。每个 <pre> = 1 页。
    
    第 0 页: 元数据头部（pre[0]，无 class）
    第 1 页: 版权/目录等（pre[1] 起带 class="newpage"）
    
    每页独立清理页眉/页脚运行头。
    """
    pages = []
    for i, pre in enumerate(all_pres):
        txt = pre.get_text()
        # 首页（pre[0] 元数据页）不做页眉清理
        is_meta_page = (i == 0)
        page_text = _clean_page_header_footer(txt, is_first_page=is_meta_page)
        pages.append(page_text)

    return pages


def fetch_rfc_html(rfc_number: str) -> RfcResult:
    """
    获取 RFC 的 HTML 页面，提取元数据和纯文本内容

    参数:
        rfc_number: RFC 编号

    返回:
        RfcResult 包含元数据和内容
    """
    last_error = None

    sources = [
        ("html", RFC_HTML_URL.format(rfc_number)),
        ("txt", "https://www.rfc-editor.org/rfc/rfc{}.txt".format(rfc_number)),
    ]

    result = RfcResult()
    html_content = None
    text_content = None

    for source_type, url in sources:
        try:
            logger.info("正在尝试获取 RFC %s 从: %s", rfc_number, url)
            resp = requests.get(
                url,
                timeout=REQUEST_TIMEOUT,
                headers={
                    "User-Agent": "RFC-Site/1.0",
                    "Accept": "text/html, text/plain, */*",
                },
            )

            if resp.status_code == 200:
                if source_type == "html":
                    html_content = resp.text
                    result.meta = _extract_meta_from_html(html_content)
                    result.html = html_content

                    # 解析页面结构
                    # pre[0] = 元数据头部, pre[1] = 版权页, pre[2] = 目录 (Table of Contents)
                    # pre[3]~ 内容页（每页一个 <pre class="newpage">，中段夹页直接续接）
                    soup = BeautifulSoup(html_content, "html.parser")
                    all_pres = soup.find_all("pre")

                    # 全文合并（兼容旧有 content 字段）
                    text_parts = []
                    for pre in all_pres:
                        text_parts.append(pre.get_text())
                    text_content = "\n".join(text_parts)
                    result.content = text_content

                    # 提取 TOC（pre[2] 是目录页）
                    result.toc = _extract_toc(all_pres)

                    # 分页：TOC 之后的每个 <pre class="newpage"> 作为一个内容页
                    # pre[0] 头部 + pre[1] 版权 + pre[2] TOC 合并为第 0 页（元数据页）
                    # pre[3]~pre[n] 每页独立（注意页码从第 1 页头部的 [Page 1] 开始）
                    result.pages = _extract_pages(all_pres, result.toc)

                    result.meta.number = rfc_number

                    logger.info(
                        "成功获取 RFC %s HTML (%d chars, %d pres, %d pages, %d toc)",
                        rfc_number, len(html_content), len(all_pres),
                        len(result.pages), len(result.toc),
                    )
                    return result

                elif source_type == "txt" and not text_content:
                    text_content = resp.text
                    result.content = text_content
                    logger.info("成功获取 RFC %s TXT (%d chars)", rfc_number, len(text_content))
                    if html_content is None:
                        return result

            elif resp.status_code == 404:
                logger.warning("RFC %s 在 %s 不存在 (404)", rfc_number, url)
                continue
            else:
                logger.warning(
                    "获取 RFC %s 失败，状态码: %d 从 %s",
                    rfc_number, resp.status_code, url,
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
