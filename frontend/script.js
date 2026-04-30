/**
 * RFC-Site 前端交互逻辑
 * 支持查询、翻译、复制、下载、分页、目录导航
 */

(function () {
    "use strict";

    // --- DOM 引用 ---
    const form = document.getElementById("rfc-form");
    const input = document.getElementById("rfc-number");
    const submitBtn = document.getElementById("submit-btn");
    const translateCheck = document.getElementById("translate");
    const loading = document.getElementById("loading");
    const loadingText = document.getElementById("loading-text");
    const result = document.getElementById("result");
    const metaBar = document.getElementById("meta-bar");
    const resultNumber = document.getElementById("result-number");
    const contentEl = document.getElementById("rfc-content");
    const contentText = document.getElementById("rfc-content-text");
    const error = document.getElementById("error");
    const errorMessage = document.getElementById("error-message");
    const placeholder = document.getElementById("placeholder");
    const copyBtn = document.getElementById("copy-btn");
    const downloadBtn = document.getElementById("download-btn");
    const clearBtn = document.getElementById("clear-btn");
    const toast = document.getElementById("toast");

    // 目录
    const tocPanel = document.getElementById("toc-panel");
    const tocList = document.getElementById("toc-list");
    const tocToggle = document.getElementById("toc-toggle");
    const tocClose = document.getElementById("toc-close");

    // 分页
    const pageNavTop = document.getElementById("page-nav-top");
    const pageNavBottom = document.getElementById("page-nav-bottom");
    const pagePrev = document.getElementById("page-prev");
    const pageNext = document.getElementById("page-next");
    const pageFirst = document.getElementById("page-first");
    const pageLast = document.getElementById("page-last");
    const pagePrevBottom = document.getElementById("page-prev-bottom");
    const pageNextBottom = document.getElementById("page-next-bottom");
    const pageFirstBottom = document.getElementById("page-first-bottom");
    const pageLastBottom = document.getElementById("page-last-bottom");
    const pageIndicator = document.getElementById("page-indicator");
    const pageIndicatorBottom = document.getElementById("page-indicator-bottom");

    let toastTimer = null;
    let lastResultData = null; // 保存最后一次查询结果
    let pages = [];            // 各页内容
    let toc = [];              // 目录项
    let currentPage = 0;       // 当前页码

    // --- 工具函数 ---

    /** 显示 Toast 通知 */
    function showToast(message, duration = 2500) {
        toast.textContent = message;
        toast.classList.remove("hidden");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toast.classList.add("hidden");
        }, duration);
    }

    /** 显示加载状态 */
    function showLoading(text = "正在查询...") {
        loadingText.textContent = text;
        loading.classList.remove("hidden");
        result.classList.add("hidden");
        error.classList.add("hidden");
        placeholder.classList.add("hidden");
        tocPanel.classList.add("hidden");
        submitBtn.disabled = true;
    }

    /** 隐藏加载状态 */
    function hideLoading() {
        loading.classList.add("hidden");
        submitBtn.disabled = false;
    }

    /** HTML 转义 */
    function escapeHtml(text) {
        const div = document.createElement("div");
        div.textContent = text;
        return div.innerHTML;
    }

    /** 构建 RFC 链接（带悬浮 tooltip） */
    function rfcLink(num, relationship) {
        const tips = {
            "废弃": `该 RFC 废弃了 RFC ${num}`,
            "被废弃": `RFC ${num} 废弃了当前文档`,
            "更新": `该 RFC 更新了 RFC ${num}`,
            "被更新": `RFC ${num} 更新了当前文档`,
        };
        const tip = tips[relationship] || `RFC ${num}`;
        return `<a href="/?rfc=${num}" class="rfc-link" data-rfc="${num}" title="${escapeHtml(tip)}">RFC ${num}</a>`;
    }

    /** 构建 RFC 编号列表的 HTML */
    function formatRfcList(nums, label) {
        if (!nums || nums.length === 0) return "";
        const links = nums.map(n => rfcLink(n, label)).join(", ");
        return `<span class="meta-item"><strong>${label}:</strong> ${links}</span>`;
    }

    /** 渲染元数据栏 */
    function renderMeta(data) {
        const meta = data.meta || {};
        const parts = [];

        if (data.title) {
            parts.push(`<span class="meta-item meta-title">${escapeHtml(data.title)}</span>`);
        }

        const statusDate = [];
        if (data.status) {
            const statusClass = "status-" + data.status.toLowerCase().replace(/\s+/g, "-");
            statusDate.push(`<span class="meta-item"><span class="status-badge ${statusClass}">${escapeHtml(data.status)}</span></span>`);
        }
        if (data.publication_date) {
            statusDate.push(`<span class="meta-item">📅 ${escapeHtml(data.publication_date)}</span>`);
        }
        if (meta.has_errata) {
            statusDate.push(`<span class="meta-item errata-badge">⚠️ 存在勘误</span>`);
        }
        if (statusDate.length > 0) {
            parts.push(`<div class="meta-row">${statusDate.join("")}</div>`);
        }

        if (data.authors) {
            parts.push(`<span class="meta-item">👤 ${escapeHtml(data.authors)}</span>`);
        }

        if (meta.obsoletes && meta.obsoletes.length > 0) {
            parts.push(`<div class="meta-row rel-row">${formatRfcList(meta.obsoletes, "废弃")}</div>`);
        }
        if (meta.obsoleted_by && meta.obsoleted_by.length > 0) {
            parts.push(`<div class="meta-row rel-row">${formatRfcList(meta.obsoleted_by, "被废弃")}</div>`);
        }
        if (meta.updates && meta.updates.length > 0) {
            parts.push(`<div class="meta-row rel-row">${formatRfcList(meta.updates, "更新")}</div>`);
        }
        if (meta.updated_by && meta.updated_by.length > 0) {
            parts.push(`<div class="meta-row rel-row">${formatRfcList(meta.updated_by, "被更新")}</div>`);
        }

        metaBar.innerHTML = parts.join("");
    }

    /** 将内容中的 RFC nnnn 引用转换为可点击链接 */
    function linkifyRfcReferences(text) {
        return text.replace(
            /\[?(RFC\s*)(\d{4,5})\]?/gi,
            (match, prefix, num) => {
                return `<a href="/?rfc=${num}" class="rfc-link-inline" data-rfc="${num}">RFC ${num}</a>`;
            }
        );
    }

    /** 将纯文本转为 HTML（转义 + 链接化 + 换行格式） */
    function textToHtml(text) {
        const escaped = escapeHtml(text);
        return linkifyRfcReferences(escaped);
    }

    /** 显示指定页 */
    function renderPage(pageIndex) {
        if (!pages || pages.length === 0) return;

        if (pageIndex < 0) pageIndex = 0;
        if (pageIndex >= pages.length) pageIndex = pages.length - 1;
        currentPage = pageIndex;

        const pageText = pages[pageIndex];
        contentText.innerHTML = textToHtml(pageText);

        // 更新指示器
        const indicator = `第 ${pageIndex + 1} 页 / 共 ${pages.length} 页`;
        pageIndicator.textContent = indicator;
        pageIndicatorBottom.textContent = indicator;

        // 更新按钮状态
        const disableFirst = pageIndex <= 0;
        const disableLast = pageIndex >= pages.length - 1;
        [pagePrev, pagePrevBottom].forEach(b => b.disabled = disableFirst);
        [pageNext, pageNextBottom].forEach(b => b.disabled = disableLast);
        [pageFirst, pageFirstBottom].forEach(b => b.disabled = disableFirst);
        [pageLast, pageLastBottom].forEach(b => b.disabled = disableLast);

        // 确保导航可见
        pageNavTop.classList.remove("hidden");
        pageNavBottom.classList.remove("hidden");

        // 高亮当前目录项
        highlightTocItem(pageIndex);

        // 回到顶部
        contentEl.scrollTop = 0;
    }

    /** 高亮目录中对应的项 */
    function highlightTocItem(pageIndex) {
        const items = tocList.querySelectorAll(".toc-item");
        let activeIdx = -1;
        for (let i = 0; i < toc.length; i++) {
            const item = toc[i];
            // 找到最后一个 page_index <= currentPage 的项
            if (item.page_index <= currentPage) {
                activeIdx = i;
            }
        }
        items.forEach((el, i) => {
            el.classList.toggle("toc-active", i === activeIdx);
        });
    }

    /** 显示结果（含分页） */
    function showResult(data) {
        lastResultData = data;

        resultNumber.textContent = data.rfc_number;

        // 保存分页数据
        pages = data.pages || [];
        toc = data.toc || [];

        // 渲染元数据
        renderMeta(data);

        if (pages.length > 0) {
            // 分页模式
            currentPage = 0;
            renderPage(0);
        } else {
            // 无分页（TXT 回退情况）：全量显示
            const html = textToHtml(data.content);
            contentText.innerHTML = html;
            pageNavTop.classList.add("hidden");
            pageNavBottom.classList.add("hidden");
        }

        // 渲染目录
        renderToc(toc);

        result.classList.remove("hidden");
        error.classList.add("hidden");
        placeholder.classList.add("hidden");
        hideLoading();
    }

    /** 显示错误 */
    function showError(msg) {
        errorMessage.textContent = msg;
        error.classList.remove("hidden");
        result.classList.add("hidden");
        placeholder.classList.add("hidden");
        tocPanel.classList.add("hidden");
        hideLoading();
    }

    // --- 目录渲染 ---
    function renderToc(tocData) {
        tocList.innerHTML = "";
        if (!tocData || tocData.length === 0) {
            tocList.innerHTML = '<div class="toc-empty">无目录信息</div>';
            return;
        }

        tocData.forEach((item, index) => {
            const div = document.createElement("div");
            div.className = "toc-item";
            // 缩进判断：子节有额外缩进
            const indent = item.label.match(/^\s+/);
            const level = indent ? Math.floor(indent[0].length / 2) + 1 : 1;
            div.style.paddingLeft = (level * 12) + "px";
            div.textContent = item.label;
            div.dataset.pageIndex = item.page_index;
            div.dataset.index = index;
            div.addEventListener("click", function () {
                const pi = parseInt(this.dataset.pageIndex);
                if (!isNaN(pi) && pi >= 0 && pi < pages.length) {
                    renderPage(pi);
                    // 移动端自动关闭目录
                    if (window.innerWidth <= 600) {
                        tocPanel.classList.add("hidden");
                    }
                }
            });
            tocList.appendChild(div);
        });
    }

    // --- 复制 ---
    function copyToClipboard(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => {
                showToast("✅ 已复制到剪贴板");
            }).catch(() => {
                fallbackCopy(text);
            });
        } else {
            fallbackCopy(text);
        }
    }

    function fallbackCopy(text) {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand("copy");
            showToast("✅ 已复制到剪贴板");
        } catch {
            showToast("❌ 复制失败");
        }
        document.body.removeChild(textarea);
    }

    /** 下载文本文件 */
    function downloadText(text, filename) {
        const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast("⬇️ 下载完成");
    }

    /** 获取显示用的文本（当前页） */
    function getDisplayText() {
        if (pages.length > 0 && currentPage >= 0 && currentPage < pages.length) {
            return pages[currentPage];
        }
        return contentText.textContent || "";
    }

    /** 获取全文（用于复制/下载全部） */
    function getFullText() {
        if (pages.length > 0) {
            return pages.join("\n\n");
        }
        return contentText.textContent || "";
    }

    // --- 核心查询逻辑 ---

    async function queryRfc(rfcNumber, translate) {
        showLoading(translate ? "正在查询并翻译..." : "正在查询...");
        tocPanel.classList.add("hidden");

        try {
            const resp = await fetch(`/api/rfc/${rfcNumber}?translate=${translate}`);

            if (!resp.ok) {
                const errText = await resp.text();
                let detail = errText;
                try {
                    const errJson = JSON.parse(errText);
                    detail = errJson.detail || errText;
                } catch {}
                throw new Error(detail || `请求失败 (${resp.status})`);
            }

            const data = await resp.json();

            if (!data.content || !data.content.trim()) {
                throw new Error("返回内容为空");
            }

            // 更新 URL（不刷新页面）
            const url = new URL(window.location);
            url.searchParams.set("rfc", rfcNumber);
            if (translate) {
                url.searchParams.set("translate", "1");
            } else {
                url.searchParams.delete("translate");
            }
            url.searchParams.delete("page");
            window.history.replaceState({ rfc: rfcNumber, translate }, "", url);

            showResult(data);

        } catch (err) {
            showError(err.message || "查询失败，请检查网络连接");
            console.error("查询错误:", err);
        }
    }

    // --- 事件绑定 ---

    // 链接点击委托
    function handleRfcLinkClick(e) {
        const link = e.target.closest(".rfc-link, .rfc-link-inline");
        if (link) {
            e.preventDefault();
            const rfcNum = link.dataset.rfc;
            if (rfcNum) {
                input.value = rfcNum;
                queryRfc(rfcNum, translateCheck.checked).catch(console.error);
            }
        }
    }

    // 目录项中的链接点击
    metaBar.addEventListener("click", handleRfcLinkClick);
    contentEl.addEventListener("click", function (e) {
        // 目录点击由 toc-item 处理
        handleRfcLinkClick(e);
    });

    // 表单提交
    form.addEventListener("submit", async function (e) {
        e.preventDefault();

        const rfcNumber = input.value.trim();
        if (!rfcNumber) {
            showError("请输入 RFC 编号");
            return;
        }

        const cleaned = rfcNumber.replace(/^[rR][fF][cC]\s*/g, "").trim();
        if (!/^\d+$/.test(cleaned)) {
            showError("RFC 编号必须为数字，如 2616");
            return;
        }

        const translate = translateCheck.checked;
        await queryRfc(cleaned, translate);
    });

    // 分页导航
    function goPrevPage() {
        if (currentPage > 0) renderPage(currentPage - 1);
    }
    function goNextPage() {
        if (currentPage < pages.length - 1) renderPage(currentPage + 1);
    }

    function goFirstPage() {
        if (pages.length > 0) renderPage(0);
    }
    function goLastPage() {
        if (pages.length > 0) renderPage(pages.length - 1);
    }

    pagePrev.addEventListener("click", goPrevPage);
    pagePrevBottom.addEventListener("click", goPrevPage);
    pageNext.addEventListener("click", goNextPage);
    pageNextBottom.addEventListener("click", goNextPage);
    pageFirst.addEventListener("click", goFirstPage);
    pageFirstBottom.addEventListener("click", goFirstPage);
    pageLast.addEventListener("click", goLastPage);
    pageLastBottom.addEventListener("click", goLastPage);

    // 键盘快捷键：左右翻页 / Ctrl+Enter 切换翻译
    document.addEventListener("keydown", function (e) {
        // 在输入框中时
        if (e.target === input) {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                translateCheck.checked = !translateCheck.checked;
                form.requestSubmit();
            }
            return;
        }

        // 不在输入框中时，左右翻页
        if (e.key === "ArrowLeft" && pages.length > 0) {
            goPrevPage();
        }
        if (e.key === "ArrowRight" && pages.length > 0) {
            goNextPage();
        }
    });

    // 目录面板
    tocToggle.addEventListener("click", function () {
        tocPanel.classList.toggle("hidden");
    });
    tocClose.addEventListener("click", function () {
        tocPanel.classList.add("hidden");
    });

    // 复制（复制当前页内容）
    copyBtn.addEventListener("click", function () {
        const text = getFullText();
        if (!text) return;
        copyToClipboard(text);
    });

    // 下载（下载全文）
    downloadBtn.addEventListener("click", function () {
        const text = getFullText();
        const num = resultNumber.textContent;
        if (!text || !num) return;
        const isTranslated = translateCheck.checked;
        const suffix = isTranslated ? "-zh.txt" : ".txt";
        downloadText(text, `rfc${num}${suffix}`);
    });

    // 清除
    clearBtn.addEventListener("click", function () {
        result.classList.add("hidden");
        error.classList.add("hidden");
        placeholder.classList.remove("hidden");
        tocPanel.classList.add("hidden");
        input.value = "";
        input.focus();
        lastResultData = null;
        pages = [];
        toc = [];
        currentPage = 0;
        const url = new URL(window.location);
        url.searchParams.delete("rfc");
        url.searchParams.delete("translate");
        url.searchParams.delete("page");
        window.history.replaceState({}, "", url);
    });

    // --- 初始化 ---

    const urlParams = new URLSearchParams(window.location.search);
    const urlRfc = urlParams.get("rfc") || urlParams.get("rfc-number");
    const urlTranslate = urlParams.get("translate");

    if (urlRfc && /^\d+$/.test(urlRfc)) {
        input.value = urlRfc;
        if (urlTranslate === "1") {
            translateCheck.checked = true;
        }
        queryRfc(urlRfc, urlTranslate === "1");
    } else {
        input.focus();
    }

    console.log("RFC-Site 前端已加载 🚀 (v3 with pagination)");
})();
