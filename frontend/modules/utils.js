/** 工具函数 */
export function esc(text) {
  const d = document.createElement("div")
  d.textContent = text
  return d.innerHTML
}

let toastTimer

export function toast(msg, dur = 2500, el) {
  const t = el || document.getElementById("toast")
  t.textContent = msg
  t.classList.remove("hidden")
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => t.classList.add("hidden"), dur)
}

export function copyText(text, cb = () => {}) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(cb).catch(() => fallbackCopy(text, cb))
  } else {
    fallbackCopy(text, cb)
  }
}

function fallbackCopy(text, cb) {
  const ta = document.createElement("textarea")
  ta.value = text
  ta.style.position = "fixed"
  ta.style.opacity = "0"
  document.body.appendChild(ta)
  ta.select()
  try { document.execCommand("copy"); cb() } catch { /* noop */ }
  document.body.removeChild(ta)
}

export function downloadText(text, filename) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
