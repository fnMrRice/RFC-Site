/** 渲染模块（纯渲染，不直接调用 api） */
import { state, dom } from "./state.js"
import { esc } from "./utils.js"

/* ---------- 元数据 ---------- */

function rfcLink(n, rel) {
  const tips = {
    "废弃": `该 RFC 废弃了 RFC ${n}`,
    "被废弃": `RFC ${n} 废弃了当前文档`,
    "更新": `该 RFC 更新了 RFC ${n}`,
    "被更新": `RFC ${n} 更新了当前文档`,
  }
  return `<a href="/?rfc=${n}" class="rfc-link" data-rfc="${n}" title="${esc(tips[rel] || `RFC ${n}`)}">RFC ${n}</a>`
}

function fmtList(nums, label) {
  if (!nums?.length) return ""
  return `<span class="meta-item"><strong>${label}:</strong> ${nums.map(n => rfcLink(n, label)).join(", ")}</span>`
}

export function renderMeta(data) {
  const m = data.meta || {}
  const parts = []
  let titleHtml = data.title ? esc(data.title) : ""
  if (m.obsoleted_by?.length) titleHtml += ' <span class="obsolete-badge">⚠️ 已废弃</span>'
  if (data.title) parts.push(`<span class="meta-item meta-title">${titleHtml}</span>`)

  const stats = []
  if (data.status) {
    const sc = "status-" + data.status.toLowerCase().replace(/\s+/g, "-")
    stats.push(`<span class="meta-item"><span class="status-badge ${sc}">${esc(data.status)}</span></span>`)
  }
  if (data.publication_date) stats.push(`<span class="meta-item">📅 ${esc(data.publication_date)}</span>`)
  if (m.has_errata) stats.push(`<span class="meta-item errata-badge">⚠️ 存在勘误</span>`)
  if (stats.length) parts.push(`<div class="meta-row">${stats.join("")}</div>`)
  if (data.authors) parts.push(`<span class="meta-item">👤 ${esc(data.authors)}</span>`)

  for (const [key, label] of [["obsoletes","废弃"],["obsoleted_by","被废弃"],["updates","更新"],["updated_by","被更新"]]) {
    if (m[key]?.length) parts.push(`<div class="meta-row rel-row">${fmtList(m[key], label)}</div>`)
  }
  dom.metaBar.innerHTML = parts.join("")
}

/* ---------- 正文链接化 ---------- */

export function linkify(text) {
  return esc(text).replace(
    /\[?(RFC\s*)(\d{4,5})\]?/gi,
    (_, p, n) => `<a href="/?rfc=${n}" class="rfc-link-inline" data-rfc="${n}">RFC ${n}</a>`
  )
}

/* ---------- 导航 ---------- */

export function updateNav() {
  const cp = state.curPage, tp = state.totalPages
  const label = `第 ${cp + 1} 页 / 共 ${tp} 页`
  dom.pageInd.forEach(el => el.textContent = label)
  const f = cp <= 0, l = cp >= tp - 1
  dom.pageFirst.forEach(b => b.disabled = f)
  dom.pagePrev.forEach(b => b.disabled = f)
  dom.pageNext.forEach(b => b.disabled = l)
  dom.pageLast.forEach(b => b.disabled = l)
  dom.pageNavTop.classList.remove("hidden")
  dom.pageNavBot.classList.remove("hidden")
}

export function highlightToc(pageIdx) {
  const items = dom.tocList.querySelectorAll(".toc-item")
  let ai = -1
  for (let j = 0; j < state.toc.length; j++) {
    if (state.toc[j].page_index <= pageIdx) ai = j
  }
  items.forEach((el, j) => el.classList.toggle("toc-active", j === ai))
}

/* ---------- 展示 ---------- */

export function showResult(data, pageContent) {
  state.lastData = data
  dom.resultNum.textContent = data.rfc_number
  const title = data.title || `RFC ${data.rfc_number}`
  const obs = data.meta?.obsoleted_by?.length > 0
  document.title = `RFC ${data.rfc_number}${obs ? " ⚠️ 已废弃" : ""} - ${title}`

  state.toc = data.toc || []
  state.totalPages = data.total_pages || 0

  renderMeta(data)

  if (state.totalPages > 0) {
    state.pageCache = {}
    if (pageContent) {
      state.pageCache[0] = pageContent
      state.curPage = 0
      dom.contentText.innerHTML = linkify(pageContent)
      updateNav()
    } else {
      state.curPage = 0
      dom.contentText.innerHTML = "<p>正在加载...</p>"
    }
  } else {
    dom.contentText.innerHTML = linkify(data.content)
    dom.pageNavTop.classList.add("hidden")
    dom.pageNavBot.classList.add("hidden")
  }

  renderToc(state.toc)
  dom.result.classList.remove("hidden")
  dom.error.classList.add("hidden")
  dom.placeholder.classList.add("hidden")
}

export function showError(msg) {
  dom.errorMsg.textContent = msg
  dom.error.classList.remove("hidden")
  dom.result.classList.add("hidden")
  dom.placeholder.classList.add("hidden")
}

/* ---------- 目录 ---------- */

export function renderToc(tocData) {
  dom.tocList.innerHTML = ""
  if (!tocData?.length) {
    dom.tocList.innerHTML = '<div class="toc-empty">无目录信息</div>'
    return
  }
  tocData.forEach((item, i) => {
    const div = document.createElement("div")
    div.className = "toc-item"
    const indent = item.label.match(/^\s+/)
    const lvl = indent ? Math.floor(indent[0].length / 2) + 1 : 1
    div.style.paddingLeft = (lvl * 12) + "px"
    div.textContent = item.label
    div.dataset.pageIndex = item.page_index
    div.dataset.index = i
    div.addEventListener("click", () => {
      const pi = parseInt(div.dataset.pageIndex)
      if (!isNaN(pi) && pi >= 0 && pi < state.totalPages) {
        // dispatch custom event, app.js handles it
        document.dispatchEvent(new CustomEvent("go-page", { detail: pi }))
      }
    })
    dom.tocList.appendChild(div)
  })
}
