/** API 请求（纯 fetch，无渲染依赖） */
import { state } from "./state.js"

export async function queryRfc(num, trans, page) {
  const pageIdx = (page !== undefined && page >= 0) ? page : 0
  const url = `/api/rfc/${num}?translate=${trans}&page=${pageIdx}`
  const r = await fetch(url)
  if (!r.ok) {
    const text = await r.text()
    let detail = text
    try { detail = JSON.parse(text).detail || text } catch {}
    throw new Error(detail || `请求失败 (${r.status})`)
  }
  const data = await r.json()
  if (!data.content?.trim()) throw new Error("返回内容为空")
  return { data, pageIdx }
}

export async function fetchPage(pageIdx) {
  if (state.fetching) return null
  state.fetching = true
  try {
    const r = await fetch(`/api/rfc/${state.curRFC}?translate=${state.curTrans}&page=${pageIdx}`)
    if (!r.ok) {
      if (pageIdx !== 0) {
        const fb = await fetch(`/api/rfc/${state.curRFC}?translate=${state.curTrans}&page=0`)
        if (fb.ok) {
          const fd = await fb.json()
          state.totalPages = fd.total_pages || 0
          if (fd.page_content) { state.pageCache[0] = fd.page_content; state.curPage = 0; return fd.page_content }
        }
      }
      return null
    }
    const d = await r.json()
    if (d.total_pages) state.totalPages = d.total_pages
    if (d.page_content) {
      const pi = d.page_index !== undefined ? d.page_index : pageIdx
      state.pageCache[pi] = d.page_content; state.curPage = pi; return d.page_content
    }
    return null
  } catch { return null }
  finally { state.fetching = false }
}

export async function getFullText() {
  if (state.totalPages === 0) return ""
  const all = []
  let cached = true
  for (let i = 0; i < state.totalPages; i++) {
    if (state.pageCache[i] !== undefined) all.push(state.pageCache[i])
    else { cached = false; break }
  }
  if (cached) return all.join("\n\n")
  try {
    const r = await fetch(`/api/rfc/${state.curRFC}?translate=${state.curTrans}`)
    if (r.ok) {
      const d = await r.json()
      const pages = d.pages || []
      pages.forEach((t, i) => { state.pageCache[i] = t })
      return pages.join("\n\n")
    }
  } catch {}
  return ""
}
