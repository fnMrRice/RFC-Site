/** 主入口：绑定事件、协调各模块 */
import { state, dom, initDom } from "./state.js"
import { toast, copyText, downloadText } from "./utils.js"
import { queryRfc as apiQuery, fetchPage, getFullText } from "./api.js"
import { linkify, updateNav, highlightToc, showResult, showError, renderToc } from "./renderer.js"

document.addEventListener("DOMContentLoaded", () => {
  initDom()
  bindEvents()
  initFromUrl()
})

/* ---------- 加载状态 ---------- */

function showLoading(text) {
  dom.loadingText.textContent = text
  dom.loading.classList.remove("hidden")
  dom.result.classList.add("hidden")
  dom.error.classList.add("hidden")
  dom.placeholder.classList.add("hidden")
  dom.submitBtn.disabled = true
}

function hideLoading() {
  dom.loading.classList.add("hidden")
  dom.submitBtn.disabled = false
}

/* ---------- 查询 ---------- */

async function doQuery(num, trans, page) {
  showLoading(trans ? "正在查询并翻译..." : "正在查询...")
  try {
    const { data, pageIdx } = await apiQuery(num, trans, page)
    state.curRFC = num
    state.curTrans = trans

    const u = new URL(window.location)
    u.searchParams.set("rfc", num)
    if (trans) u.searchParams.set("translate", "1")
    else u.searchParams.delete("translate")
    if (pageIdx > 0) u.searchParams.set("page", String(pageIdx))
    else u.searchParams.delete("page")
    window.history.replaceState({ rfc: num, translate: trans, page: pageIdx }, "", u)

    showResult(data, data.page_content)
    if (data.total_pages > 0 && !data.page_content) {
      const t = await fetchPage(0)
      if (t) dom.contentText.innerHTML = linkify(t)
    }
  } catch (e) {
    showError(e.message || "查询失败，请检查网络连接")
    console.error("query fail:", e)
  }
  hideLoading()
}

/* ---------- 翻页 ---------- */

async function goPage(pageIdx) {
  if (state.totalPages === 0) return
  if (pageIdx < 0) pageIdx = 0
  if (pageIdx >= state.totalPages) pageIdx = state.totalPages - 1

  if (state.pageCache[pageIdx] !== undefined) {
    state.curPage = pageIdx
    dom.contentText.innerHTML = linkify(state.pageCache[pageIdx])
    updateNav()
    highlightToc(pageIdx)
    dom.content.scrollTop = 0
    return
  }

  const text = await fetchPage(pageIdx)
  if (text) {
    dom.contentText.innerHTML = linkify(text)
    highlightToc(state.curPage)
    dom.content.scrollTop = 0
  }
}

/* ---------- 事件绑定 ---------- */

function bindEvents() {

  // 表单提交
  dom.form.addEventListener("submit", async e => {
    e.preventDefault()
    const n = dom.input.value.trim()
    if (!n) { showError("请输入 RFC 编号"); return }
    const c = n.replace(/^[rR][fF][cC]\s*/g, "").trim()
    if (!/^\d+$/.test(c)) { showError("RFC 编号必须为数字"); return }
    await doQuery(c, dom.tick.checked)
  })

  // 分页按钮
  const bindClick = (el, fn) => { if (el) el.addEventListener("click", fn) }
  dom.pagePrev.forEach(el => bindClick(el, () => goPage(state.curPage - 1)))
  dom.pageNext.forEach(el => bindClick(el, () => goPage(state.curPage + 1)))
  dom.pageFirst.forEach(el => bindClick(el, () => goPage(0)))
  dom.pageLast.forEach(el => bindClick(el, () => goPage(state.totalPages - 1)))

  // 目录点击 → go-page 自定义事件
  document.addEventListener("go-page", e => goPage(e.detail))

  // RFC 链接点击
  const rfcClick = e => {
    const link = e.target.closest(".rfc-link, .rfc-link-inline")
    if (link) {
      e.preventDefault()
      const n = link.dataset.rfc
      if (n) { dom.input.value = n; doQuery(n, dom.tick.checked) }
    }
  }
  dom.metaBar.addEventListener("click", rfcClick)
  dom.content.addEventListener("click", rfcClick)

  // 复制
  dom.copyBtn.addEventListener("click", async () => {
    const t = await getFullText()
    if (t) copyText(t, () => toast("✅ 已复制到剪贴板"))
  })

  // 下载
  dom.dlBtn.addEventListener("click", async () => {
    const t = await getFullText()
    const num = dom.resultNum.textContent
    if (t && num) {
      const fn = `rfc${num}${state.curTrans ? "-zh.txt" : ".txt"}`
      downloadText(t, fn)
      toast("⬇️ 下载完成")
    }
  })

  // 清除
  dom.clearBtn.addEventListener("click", () => {
    dom.result.classList.add("hidden")
    dom.error.classList.add("hidden")
    dom.placeholder.classList.remove("hidden")
    dom.input.value = ""
    dom.input.focus()
    state.curRFC = ""; state.curTrans = false
    state.pageCache = {}; state.toc = []
    state.curPage = 0; state.totalPages = 0; state.lastData = null
    renderToc([])
    const u = new URL(window.location)
    u.searchParams.delete("rfc"); u.searchParams.delete("translate"); u.searchParams.delete("page")
    window.history.replaceState({}, "", u)
  })

  // 键盘快捷键
  document.addEventListener("keydown", e => {
    if (e.target === dom.input) {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        dom.tick.checked = !dom.tick.checked
        dom.form.requestSubmit()
      }
      return
    }
    if (e.key === "ArrowLeft" && state.totalPages > 0) goPage(state.curPage - 1)
    if (e.key === "ArrowRight" && state.totalPages > 0) goPage(state.curPage + 1)
  })
}

/* ---------- URL 初始化 ---------- */

function initFromUrl() {
  const up = new URLSearchParams(window.location.search)
  const rfc = up.get("rfc") || up.get("rfc-number")
  const tr = up.get("translate")
  const p = up.get("page")
  const pi = (p && /^\d+$/.test(p)) ? parseInt(p, 10) : 0

  if (rfc && /^\d+$/.test(rfc)) {
    dom.input.value = rfc
    if (tr === "1") dom.tick.checked = true
    doQuery(rfc, tr === "1", pi)
  } else {
    dom.input.focus()
  }
}
