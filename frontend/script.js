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

    /** 显示结果 */
    function showResult(rfcNumber, text) {
        resultNumber.textContent = rfcNumber;
        contentEl.innerHTML = `<code>${escapeHtml(text)}</code>`;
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

    /** HTML 转义 */
    function escapeHtml(text) {
        const div = document.createElement("div");
        div.textContent = text;
        return div.innerHTML;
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

            const text = await resp.text();

            if (!text || !text.trim()) {
                throw new Error("返回内容为空");
            }

            showResult(rfcNumber, text);

        } catch (err) {
            showError(err.message || "查询失败，请检查网络连接");
            console.error("查询错误:", err);
        }
    }

    // --- 事件绑定 ---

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

    /** 回车快捷提交（已由 form submit 覆盖） */

    /** 复制按钮 */
    copyBtn.addEventListener("click", function () {
        const text = contentEl.textContent || "";
        if (!text) return;
        copyToClipboard(text);
    });

    /** 下载按钮 */
    downloadBtn.addEventListener("click", function () {
        const text = contentEl.textContent || "";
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
    });

    /** 键盘快捷键: Ctrl+Enter 切换翻译并提交 */
    input.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            translateCheck.checked = !translateCheck.checked;
            form.dispatchEvent(new Event("submit"));
        }
    });

    /** 输入框自动获取焦点 */
    input.focus();

    console.log("RFC-Site 前端已加载 🚀");
})();
