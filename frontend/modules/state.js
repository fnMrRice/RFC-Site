/** 共享状态 */
export const state = {
  curRFC: "",
  curTrans: false,
  pageCache: {},
  toc: [],
  curPage: 0,
  totalPages: 0,
  lastData: null,
  fetching: false,
}

/** DOM 元素引用 */
export const dom = {}

export function initDom() {
  const $ = id => document.getElementById(id)
  Object.assign(dom, {
    form: $("rfc-form"),
    input: $("rfc-number"),
    submitBtn: $("submit-btn"),
    tick: $("translate"),
    loading: $("loading"),
    loadingText: $("loading-text"),
    result: $("result"),
    metaBar: $("meta-bar"),
    resultNum: $("result-number"),
    content: $("rfc-content"),
    contentText: $("rfc-content-text"),
    error: $("error"),
    errorMsg: $("error-message"),
    placeholder: $("placeholder"),
    copyBtn: $("copy-btn"),
    dlBtn: $("download-btn"),
    clearBtn: $("clear-btn"),
    toast: $("toast"),
    tocList: $("toc-list"),
    pageNavTop: $("page-nav-top"),
    pageNavBot: $("page-nav-bottom"),
    pagePrev: [$("page-prev"), $("page-prev-bottom")],
    pageNext: [$("page-next"), $("page-next-bottom")],
    pageFirst: [$("page-first"), $("page-first-bottom")],
    pageLast: [$("page-last"), $("page-last-bottom")],
    pageInd: [$("page-indicator"), $("page-indicator-bottom")],
  })
}
