/**
 * RFC-Site 前端交互逻辑
 * 支持查询、翻译、复制、下载、键盘快捷键等功能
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
    const error = document.getElementById("error");
    const errorMessage = document.getElementById("error-message");
    const placeholder = document.getElementById("placeholder");
    const copyBtn = document.getElementById("copy-btn");
    const downloadBtn = document.getElementById("download-btn");
    const clearBtn = document.getElementById("clear-btn");
    const toast = document.getElementById("toast");

    let toastTimer = null;
    let lastResultData = null; // 保存最后一次查询结果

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

        // 标题
        if (data.title) {
            parts.push(`<span class="meta-item meta-title">${escapeHtml(data.title)}</span>`);
        }

        // 状态 + 日期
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

        // 作者
        if (data.authors) {
            parts.push(`<span class="meta-item">👤 ${escapeHtml(data.authors)}</span>`);
        }

        // 关联 RFC（每个关系独立一行）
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

    /** 将内容中的 RFC nnnn 引用转换为可点击链接，保留原文的括号 */
    function linkifyRfcReferences(text) {
        return text.replace(
            /\[?(RFC\s*)(\d{4,5})\]?/gi,
            (match, prefix, num) => {
                return `<a href="/?rfc=${num}" class="rfc-link-inline" data-rfc="${num}">RFC ${num}</a>`;
            }
        );
    }

    /** 显示结果 */
    function showResult(data) {
        lastResultData = data;

        resultNumber.textContent = data.rfc_number;

        // 渲染元数据
        renderMeta(data);

        // 显示内容（链接化引用）
        const linkedContent = linkifyRfcReferences(escapeHtml(data.content));
        contentEl.innerHTML = `<code>${linkedContent}</code>`;

        // 显示结果区域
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
        hideLoading();
    }

    /** 复制到剪贴板 */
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

    /** 获取显示用的文本（用于复制/下载） */
    function getDisplayText() {
        return contentEl.textContent || "";
    }

    // --- 核心查询逻辑 ---

    async function queryRfc(rfcNumber, translate) {
        showLoading(translate ? "正在查询并翻译..." : "正在查询...");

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
            window.history.replaceState({ rfc: rfcNumber, translate }, "", url);

            showResult(data);

        } catch (err) {
            showError(err.message || "查询失败，请检查网络连接");
            console.error("查询错误:", err);
        }
    }

    // --- 事件绑定 ---

    // 通过事件委托处理 RFC 链接点击（元数据栏 + 正文内容）
    // 直接调用 queryRfc，避免通过 form submit 间接执行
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
    contentEl.addEventListener("click", handleRfcLinkClick);

    /** 表单提交 */
    form.addEventListener("submit", async function (e) {
        e.preventDefault();

        const rfcNumber = input.value.trim();
        if (!rfcNumber) {
            showError("请输入 RFC 编号");
            return;
        }

        // 清理输入: 移除 rfc 前缀
        const cleaned = rfcNumber.replace(/^[rR][fF][cC]\s*/g, "").trim();
        if (!/^\d+$/.test(cleaned)) {
            showError("RFC 编号必须为数字，如 2616");
            return;
        }

        const translate = translateCheck.checked;
        await queryRfc(cleaned, translate);
    });

    /** 复制按钮 */
    copyBtn.addEventListener("click", function () {
        const text = getDisplayText();
        if (!text) return;
        copyToClipboard(text);
    });

    /** 下载按钮 */
    downloadBtn.addEventListener("click", function () {
        const text = getDisplayText();
        const num = resultNumber.textContent;
        if (!text || !num) return;
        const isTranslated = translateCheck.checked;
        const suffix = isTranslated ? "-zh.txt" : ".txt";
        downloadText(text, `rfc${num}${suffix}`);
    });

    /** 清除按钮 */
    clearBtn.addEventListener("click", function () {
        result.classList.add("hidden");
        error.classList.add("hidden");
        placeholder.classList.remove("hidden");
        input.value = "";
        input.focus();
        lastResultData = null;
        const url = new URL(window.location);
        url.searchParams.delete("rfc");
        url.searchParams.delete("translate");
        window.history.replaceState({}, "", url);
    });

    /** 键盘快捷键: Ctrl+Enter 切换翻译并提交 */
    input.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            translateCheck.checked = !translateCheck.checked;
            form.dispatchEvent(new Event("submit"));
        }
    });

    // --- 初始化 ---

    // 检查 URL 参数（支持 rfc 和 rfc-number 两种参数名）
    const urlParams = new URLSearchParams(window.location.search);
    const urlRfc = urlParams.get("rfc") || urlParams.get("rfc-number");
    const urlTranslate = urlParams.get("translate");

    if (urlRfc && /^\d+$/.test(urlRfc)) {
        input.value = urlRfc;
        if (urlTranslate === "1") {
            translateCheck.checked = true;
        }
        // 直接查询，不触发 form submit 事件（防止潜在的重加载）
        queryRfc(urlRfc, urlTranslate === "1");
    } else {
        input.focus();
    }

    console.log("RFC-Site 前端已加载 🚀");
})();
