"""
RFC-Site API 测试
"""

import json
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:8000/api/rfc"


def test_rfc_7233():
    """测试 RFC 7233 返回结构和分页"""
    d = json.loads(urllib.request.urlopen(f"{BASE}/7233").read())

    assert "content" in d, "缺失 content"
    assert "pages" in d, "缺失 pages"
    assert "toc" in d, "缺失 toc"
    assert "meta" in d, "缺失 meta"

    assert len(d["pages"]) > 0, "pages 为空"
    assert len(d["toc"]) > 0, "toc 为空"
    assert len(d["content"]) > 1000, "content 太短"

    # 检查页眉清理: 第1页应直接以章节开头
    p1 = d["pages"][1]
    assert "RFC 7233" not in p1[:100], "第1页头部未清理干净"

    # 检查目录映射
    first_toc = d["toc"][0]
    assert "label" in first_toc
    assert "page" in first_toc
    assert "page_index" in first_toc

    # page_index 应在 pages 范围内
    for t in d["toc"]:
        assert 0 <= t["page_index"] < len(d["pages"]), \
            f"page_index {t['page_index']} 超出 pages 范围 [0, {len(d['pages'])})"

    print(f"✅ RFC 7233: pages={len(d['pages'])} toc={len(d['toc'])} content={len(d['content'])} chars")


def test_rfc_2616():
    """测试另一个知名 RFC"""
    d = json.loads(urllib.request.urlopen(f"{BASE}/2616").read())
    assert len(d["pages"]) > 0
    assert len(d["toc"]) > 0
    print(f"✅ RFC 2616: pages={len(d['pages'])} toc={len(d['toc'])} content={len(d['content'])} chars")


def test_rfc_not_found():
    """测试不存在的 RFC（预期返回 4xx 或 5xx 错误）"""
    try:
        urllib.request.urlopen(f"{BASE}/999999")
        assert False, "应该返回错误"
    except urllib.error.HTTPError as e:
        assert e.code in (404, 500), f"期望 404 或 500, 得到 {e.code}"
        print(f"✅ RFC 999999: 正确返回 {e.code}")


def test_metadata():
    """测试元数据提取"""
    d = json.loads(urllib.request.urlopen(f"{BASE}/7233").read())
    meta = d["meta"]
    assert meta["number"] == "7233"
    assert "HTTP" in d["title"]
    assert meta["obsoletes"] == [2616]
    print(f"✅ 元数据: title={d['title'][:40]} obsoletes={meta['obsoletes']}")


def run_all():
    test_rfc_7233()
    test_rfc_2616()
    test_rfc_not_found()
    test_metadata()
    print("\n🎉 全部测试通过!")


if __name__ == "__main__":
    run_all()
