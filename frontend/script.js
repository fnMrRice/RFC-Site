/**
 * RFC-Site 前端交互逻辑
 * 支持查询、翻译、复制、下载、分页、目录导航
 * 分页数据按需从后端获取（lazy loading）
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

    // 目录（侧边栏模式，始终可见）
    const tocList = document.getElementById("toc-list");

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
    let lastResultData = null;
    let pageCache = {};               // lazy 缓存: { 0: "page text", ... }
    let toc = [];                     // 目录项
    let currentPage = 0;              // 当前页码
    let totalPages = 0;               // 总页数
    let currentRfcNumber = "";        // 当前查询的 RFC 编号
    let currentTranslate = false;     // 当前是否翻译
    let isFetchingPage = false;       // 防止并发请求

    // --- 工具函数 ---

    function showToast(message, duration = 2500) {
        toast.textContent = message;
        toast.classList.remove("hidden");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toast.classList.add("hidden");
        }, duration);
    }

    function showLoading(text = "正在查询...") {
        loadingText.textContent = text;
        loading.classList.remove("hidden");
        result.classList.add("hidden");
        error.classList.add("hidden");
        placeholder.classList.add("hidden");
        submitBtn.disabled = true;
    }

    function hideLoading() {
        loading.classList.add("hidden");
        submitBtn.disabled = false;
    }

    function escapeHtml(text) {
        const div = document.createElement("div");
        div.textContent = text;
        return div.innerHTML;
    }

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

    function formatRfcList(nums, label) {
        if (!nums || nums.length === 0) return "";
        const links = nums.map(n => rfcLink(n, label)).join(", ");
        return `<span class="meta-item"><strong>${label}:</strong> ${links}</span>`;
    }

    function renderMeta(data) {
        const meta = data.meta || {};
        const parts = [];

        // 标题 + 废弃标识
        let titleHtml = "";
        if (data.title) {
            titleHtml = escapeHtml(data.title);
        }
        const isObsoleted = meta.obsoleted_by && meta.obsoleted_by.length > 0;
        if (isObsoleted) {
            titleHtml += ` <span class="obsolete-badge">⚠️ 已废弃</span>`;
        }
        if (data.title) {
            parts.push(`<span class="meta-item meta-title">${titleHtml}</span>`);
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

    function linkifyRfcReferences(text) {
        return text.replace(
            /\[?(RFC\s*)(\d{4,5})\]?/gi,
            (match, prefix, num) => {
                return `<a href="/?rfc=${num}" class="rfc-link-inline" data-rfc="${num}">RFC ${num}</a>`;
            }
        );
    }

    function textToHtml(text) {
        const escaped = escapeHtml(text);
        return linkifyRfcReferences(escaped);
    }

    function updatePageNav() {
        const indicator = `第 ${currentPage + 1} 页 / 共 ${totalPages} 页`;
        pageIndicator.textContent = indicator;
        pageIndicatorBottom.textContent = indicator;

        const disableFirst = currentPage <= 0;
        const disableLast = currentPage >= totalPages - 1;
        [pagePrev, pagePrevBottom].forEach(b => b.disabled = disableFirst);
        [pageNext, pageNextBottom].forEach(b => b.disabled = disableLast);
        [pageFirst, pageFirstBottom].forEach(b => b.disabled = disableFirst);
        [pageLast, pageLastBottom].forEach(b => b.disabled = disableLast);

        pageNavTop.classList.remove("hidden");
        pageNavBottom.classList.remove("hidden");
    }

    async function fetchPageFromServer(pageIndex) {
        if (isFetchingPage) return null;
        isFetchingPage = true;

        try {
            const url = `/api/rfc/${currentRfcNumber}?translate=${currentTranslate}&page=${pageIndex}`;
            const resp = await fetch(url);

            if (!resp.ok) {
                if (pageIndex !== 0) {
                    const fallbackResp = await fetch(`/api/rfc/${currentRfcNumber}?translate=${currentTranslate}&page=0`);
                    if (fallbackResp.ok) {
                        const fallbackData = await fallbackResp.json();
                        totalPages = fallbackData.total_pages || 0;
                        if (fallbackData.page_content) {
                            pageCache[0] = fallbackData.page_content;
                            currentPage = 0;
                            updatePageNav();
                            return fallbackData.page_content;
                        }
                    }
                }
                return null;
            }

            const data = await resp.json();

            if (data.total_pages) {
                totalPages = data.total_pages;
            }

            if (data.page_auto_corrected) {
                currentPage = 0;
                showToast("⚠️ 指定页不存在，已跳转到首页");
            }

            if (data.page_content) {
                const actualPage = data.page_index !== undefined ? data.page_index : pageIndex;
                pageCache[actualPage] = data.page_content;
                currentPage = actualPage;
                updatePageNav();
                return data.page_content;
            }

            return null;
        } catch (err) {
            console.error("获取页面失败:", err);
            return null;
        } finally {
            isFetchingPage = false;
        }
    }

    async function renderPage(pageIndex) {
        if (totalPages === 0) return;

        if (pageIndex < 0) pageIndex = 0;
        if (pageIndex >= totalPages) pageIndex = totalPages - 1;

        if (pageCache[pageIndex] !== undefined) {
            currentPage = pageIndex;
            contentText.innerHTML = textToHtml(pageCache[pageIndex]);
            updatePageNav();
            highlightTocItem(pageIndex);
            contentEl.scrollTop = 0;
            return;
        }

        const pageText = await fetchPageFromServer(pageIndex);
        if (pageText) {
            contentText.innerHTML = textToHtml(pageText);
            highlightTocItem(currentPage);
            contentEl.scrollTop = 0;
        }
    }

    function highlightTocItem(pageIndex) {
        const items = tocList.querySelectorAll(".toc-item");
        let activeIdx = -1;
        for (let i = 0; i < toc.length; i++) {
            if (toc[i].page_index <= pageIndex) {
                activeIdx = i;
            }
        }
        items.forEach((el, i) => {
            el.classList.toggle("toc-active", i === activeIdx);
        });
    }

    function showResult(data) {
        lastResultData = data;

        resultNumber.textContent = data.rfc_number;
        // 更新页面标题
        const rfcNum = data.rfc_number;
        const titleText = data.title ? data.title : `RFC ${rfcNum}`;
        const obscured = (data.meta && data.meta.obsoleted_by && data.meta.obsoleted_by.length > 0);
        document.title = `RFC ${rfcNum}${obscured ? ' ⚠️ 已废弃' : ''} - ${titleText}`;

        toc = data.toc || [];
        totalPages = data.total_pages || 0;

        renderMeta(data);

        if (totalPages > 0) {
            pageCache = {};

            if (data.page_content) {
                pageCache[0] = data.page_content;
                currentPage = 0;
                contentText.innerHTML = textToHtml(data.page_content);
                updatePageNav();
            } else {
                currentPage = 0;
                contentText.innerHTML = "<p>正在加载...</p>";
                fetchPageFromServer(0).then(text => {
                    if (text) contentText.innerHTML = textToHtml(text);
                });
            }
        } else {
            const html = textToHtml(data.content);
            contentText.innerHTML = html;
            pageNavTop.classList.add("hidden");
            pageNavBottom.classList.add("hidden");
        }

        renderToc(toc);

        result.classList.remove("hidden");
        error.classList.add("hidden");
        placeholder.classList.add("hidden");
        hideLoading();
    }

    function showError(msg) {
        errorMessage.textContent = msg;
        error.classList.remove("hidden");
        result.classList.add("hidden");
        placeholder.classList.add("hidden");
        hideLoading();
    }

    // --- 目录渲染（侧边栏模式） ---
    function renderToc(tocData) {
        tocList.innerHTML = "";
        if (!tocData || tocData.length === 0) {
            tocList.innerHTML = '<div class="toc-empty">无目录信息</div>';
            return;
        }

        tocData.forEach((item, index) => {
            const div = document.createElement("div");
            div.className = "toc-item";
            const indent = item.label.match(/^\s+/);
            const level = indent ? Math.floor(indent[0].length / 2) + 1 : 1;
            div.style.paddingLeft = (level * 12) + "px";
            div.textContent = item.label;
            div.dataset.pageIndex = item.page_index;
            div.dataset.index = index;
            div.addEventListener("click", async function () {
                const pi = parseInt(this.dataset.pageIndex);
                if (!isNaN(pi) && pi >= 0 && pi < totalPages) {
                    await renderPage(pi);
                }
            });
            tocList.appendChild(div);
        });
    }

    // --- 复制 ---
    async function getFullText() {
        if (totalPages === 0) return contentText.textContent || "";

        const allPages = [];
        let allCached = true;
        for (let i = 0; i < totalPages; i++) {
            if (pageCache[i] !== undefined) {
                allPages.push(pageCache[i]);
            } else {
                allCached = false;
                break;
            }
        }

        if (allCached) {
            return allPages.join("\n\n");
        }

        try {
            const resp = await fetch(`/api/rfc/${currentRfcNumber}?translate=${currentTranslate}`);
            if (resp.ok) {
                const data = await resp.json();
                const pages = data.pages || [];
                pages.forEach((text, i) => { pageCache[i] = text; });
                return pages.join("\n\n");
            }
        } catch (err) {
            console.error("获取全文失败:", err);
        }

        return contentText.textContent || "";
    }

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

    // --- 核心查询逻辑 ---

    async function queryRfc(rfcNumber, translate, pageNum) {
        showLoading(translate ? "正在查询并翻译..." : "正在查询...");

        const pageParam = (pageNum !== undefined && pageNum >= 0) ? pageNum : 0;
        try {
            const resp = await fetch(`/api/rfc/${rfcNumber}?translate=${translate}&page=${pageParam}`);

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

            currentRfcNumber = rfcNumber;
            currentTranslate = translate;

            // 更新 URL
            const url = new URL(window.location);
            url.searchParams.set("rfc", rfcNumber);
            if (translate) {
                url.searchParams.set("translate", "1");
            } else {
                url.searchParams.delete("translate");
            }
            if (pageParam > 0) {
                url.searchParams.set("page", String(pageParam));
            } else {
                url.searchParams.delete("page");
            }
            window.history.replaceState({ rfc: rfcNumber, translate, page: pageParam }, "", url);

            showResult(data);

        } catch (err) {
            showError(err.message || "查询失败，请检查网络连接");
            console.error("查询错误:", err);
        }
    }

    // --- 事件绑定 ---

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

    metaBar.addEventListener("click", handleRfcLinkClick);
    contentEl.addEventListener("click", function (e) {
        handleRfcLinkClick(e);
    });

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
    async function goPrevPage() {
        if (currentPage > 0) await renderPage(currentPage - 1);
    }
    async function goNextPage() {
        if (currentPage < totalPages - 1) await renderPage(currentPage + 1);
    }
    async function goFirstPage() {
        if (totalPages > 0) await renderPage(0);
    }
    async function goLastPage() {
        if (totalPages > 0) await renderPage(totalPages - 1);
    }

    pagePrev.addEventListener("click", goPrevPage);
    pagePrevBottom.addEventListener("click", goPrevPage);
    pageNext.addEventListener("click", goNextPage);
    pageNextBottom.addEventListener("click", goNextPage);
    pageFirst.addEventListener("click", goFirstPage);
    pageFirstBottom.addEventListener("click", goFirstPage);
    pageLast.addEventListener("click", goLastPage);
    pageLastBottom.addEventListener("click", goLastPage);

    document.addEventListener("keydown", function (e) {
        if (e.target === input) {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                translateCheck.checked = !translateCheck.checked;
                form.requestSubmit();
            }
            return;
        }

        if (e.key === "ArrowLeft" && totalPages > 0) {
            goPrevPage();
        }
        if (e.key === "ArrowRight" && totalPages > 0) {
            goNextPage();
        }
    });

    copyBtn.addEventListener("click", async function () {
        const text = await getFullText();
        if (!text) return;
        copyToClipboard(text);
    });

    downloadBtn.addEventListener("click", async function () {
        const text = await getFullText();
        const num = resultNumber.textContent;
        if (!text || !num) return;
        const suffix = currentTranslate ? "-zh.txt" : ".txt";
        downloadText(text, `rfc${num}${suffix}`);
    });

    clearBtn.addEventListener("click", function () {
        result.classList.add("hidden");
        error.classList.add("hidden");
        placeholder.classList.remove("hidden");
        input.value = "";
        input.focus();
        lastResultData = null;
        pageCache = {};
        toc = [];
        currentPage = 0;
        totalPages = 0;
        currentRfcNumber = "";
        currentTranslate = false;

        // 清空目录侧边栏
        tocList.innerHTML = '<div class="toc-empty">输入 RFC 编号查询后将显示目录</div>';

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
    const urlPageStr = urlParams.get("page");
    const urlPage = (urlPageStr && /^\d+$/.test(urlPageStr)) ? parseInt(urlPageStr, 10) : 0;

    if (urlRfc && /^\d+$/.test(urlRfc)) {
        input.value = urlRfc;
        if (urlTranslate === "1") {
            translateCheck.checked = true;
        }
        queryRfc(urlRfc, urlTranslate === "1", urlPage);
    } else {
        input.focus();
    }

    console.log("RFC-Site 前端已加载 🚀 (v5 sidebar + page param)");
})();
