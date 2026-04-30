(function(){"use strict";
const $=id=>document.getElementById(id),form=$("rfc-form"),input=$("rfc-number"),submitBtn=$("submit-btn"),tick=$("translate"),loading=$("loading"),lt=$("loading-text"),result=$("result"),metaBar=$("meta-bar"),rn=$("result-number"),ce=$("rfc-content"),ct=$("rfc-content-text"),err=$("error"),em=$("error-message"),ph=$("placeholder"),copyBtn=$("copy-btn"),dlBtn=$("download-btn"),clearBtn=$("clear-btn"),toast=$("toast"),tocList=$("toc-list"),pnT=$("page-nav-top"),pnB=$("page-nav-bottom"),pP=$("page-prev"),pN=$("page-next"),pF=$("page-first"),pL=$("page-last"),pPb=$("page-prev-bottom"),pNb=$("page-next-bottom"),pFb=$("page-first-bottom"),pLb=$("page-last-bottom"),pI=$("page-indicator"),pIb=$("page-indicator-bottom");
let tt,lastData,pc={},toc=[],cp=0,tp=0,curRFC="",curT=false,fetching=false;
const esc=t=>{const d=document.createElement("div");d.textContent=t;return d.innerHTML};
function st(m,d=2500){toast.textContent=m;toast.classList.remove("hidden");clearTimeout(tt);tt=setTimeout(()=>toast.classList.add("hidden"),d)}
function sl(t="正在查询..."){lt.textContent=t;loading.classList.remove("hidden");result.classList.add("hidden");err.classList.add("hidden");ph.classList.add("hidden");submitBtn.disabled=true}
function hl(){loading.classList.add("hidden");submitBtn.disabled=false}
function rfcLink(n,rel){const tips={"废弃":`该 RFC 废弃了 RFC ${n}`,"被废弃":`RFC ${n} 废弃了当前文档`,"更新":`该 RFC 更新了 RFC ${n}`,"被更新":`RFC ${n} 更新了当前文档`};return`<a href="/?rfc=${n}" class="rfc-link" data-rfc="${n}" title="${esc(tips[rel]||`RFC ${n}`)}">RFC ${n}</a>`}
function fmtList(nums,label){if(!nums||!nums.length)return"";return`<span class="meta-item"><strong>${label}:</strong> ${nums.map(n=>rfcLink(n,label)).join(", ")}</span>`}
function renderMeta(d){const m=d.meta||{},p=[];let th="";if(d.title)th=esc(d.title);const obs=m.obsoleted_by&&m.obsoleted_by.length>0;if(obs)th+=' <span class="obsolete-badge">⚠️ 已废弃</span>';
if(d.title)p.push(`<span class="meta-item meta-title">${th}</span>`);const sd=[];
if(d.status){const sc="status-"+d.status.toLowerCase().replace(/\s+/g,"-");sd.push(`<span class="meta-item"><span class="status-badge ${sc}">${esc(d.status)}</span></span>`)}
if(d.publication_date)sd.push(`<span class="meta-item">📅 ${esc(d.publication_date)}</span>`);if(m.has_errata)sd.push(`<span class="meta-item errata-badge">⚠️ 存在勘误</span>`);if(sd.length)p.push(`<div class="meta-row">${sd.join("")}</div>`)
if(d.authors)p.push(`<span class="meta-item">👤 ${esc(d.authors)}</span>`)
if(m.obsoletes&&m.obsoletes.length)p.push(`<div class="meta-row rel-row">${fmtList(m.obsoletes,"废弃")}</div>`)
if(m.obsoleted_by&&m.obsoleted_by.length)p.push(`<div class="meta-row rel-row">${fmtList(m.obsoleted_by,"被废弃")}</div>`)
if(m.updates&&m.updates.length)p.push(`<div class="meta-row rel-row">${fmtList(m.updates,"更新")}</div>`)
if(m.updated_by&&m.updated_by.length)p.push(`<div class="meta-row rel-row">${fmtList(m.updated_by,"被更新")}</div>`)
metaBar.innerHTML=p.join("")}
function linkify(t){return esc(t).replace(/\[?(RFC\s*)(\d{4,5})\]?/gi,(m,p,n)=>`<a href="/?rfc=${n}" class="rfc-link-inline" data-rfc="${n}">RFC ${n}</a>`)}
function tth(t){return linkify(t)}
function updNav(){const t=`第 ${cp+1} 页 / 共 ${tp} 页`;pI.textContent=t;pIb.textContent=t;const f=cp<=0,l=cp>=tp-1;[pP,pPb].forEach(b=>b.disabled=f);[pN,pNb].forEach(b=>b.disabled=l);[pF,pFb].forEach(b=>b.disabled=f);[pL,pLb].forEach(b=>b.disabled=l);pnT.classList.remove("hidden");pnB.classList.remove("hidden")}
async function fetchPage(i){if(fetching)return null;fetching=true;try{const r=await fetch(`/api/rfc/${curRFC}?translate=${curT}&page=${i}`);if(!r.ok){if(i!==0){const fb=await fetch(`/api/rfc/${curRFC}?translate=${curT}&page=0`);if(fb.ok){const fd=await fb.json();tp=fd.total_pages||0;if(fd.page_content){pc[0]=fd.page_content;cp=0;updNav();return fd.page_content}}}return null}
const d=await r.json();if(d.total_pages)tp=d.total_pages;if(d.page_auto_corrected){cp=0;st("⚠️ 指定页不存在，已跳转到首页")}
if(d.page_content){const pi=d.page_index!==undefined?d.page_index:i;pc[pi]=d.page_content;cp=pi;updNav();return d.page_content}return null}
catch(e){console.error("fetch fail:",e);return null}finally{fetching=false}}
async function renderPage(i){if(tp===0)return;if(i<0)i=0;if(i>=tp)i=tp-1;if(pc[i]!==undefined){cp=i;ct.innerHTML=tth(pc[i]);updNav();hlToc(i);ce.scrollTop=0;return}
const t=await fetchPage(i);if(t){ct.innerHTML=tth(t);hlToc(cp);ce.scrollTop=0}}
function hlToc(i){const items=tocList.querySelectorAll(".toc-item");let ai=-1;for(let j=0;j<toc.length;j++){if(toc[j].page_index<=i)ai=j}items.forEach((el,j)=>el.classList.toggle("toc-active",j===ai))}
function showResult(d){lastData=d;rn.textContent=d.rfc_number;const ttl=d.title?d.title:`RFC ${d.rfc_number}`;const obs=d.meta&&d.meta.obsoleted_by&&d.meta.obsoleted_by.length>0;document.title=`RFC ${d.rfc_number}${obs?" ⚠️ 已废弃":""} - ${ttl}`
toc=d.toc||[];tp=d.total_pages||0;renderMeta(d);if(tp>0){pc={};if(d.page_content){pc[0]=d.page_content;cp=0;ct.innerHTML=tth(d.page_content);updNav()}else{cp=0;ct.innerHTML="<p>正在加载...</p>";fetchPage(0).then(t=>{if(t)ct.innerHTML=tth(t)})}}else{ct.innerHTML=tth(d.content);pnT.classList.add("hidden");pnB.classList.add("hidden")}
renderToc(toc);result.classList.remove("hidden");err.classList.add("hidden");ph.classList.add("hidden");hl()}
function showError(msg){em.textContent=msg;err.classList.remove("hidden");result.classList.add("hidden");ph.classList.add("hidden");hl()}
function renderToc(td){tocList.innerHTML="";if(!td||!td.length){tocList.innerHTML='<div class="toc-empty">无目录信息</div>';return}
td.forEach((item,i)=>{const div=document.createElement("div");div.className="toc-item";const ind=item.label.match(/^\s+/),lvl=ind?Math.floor(ind[0].length/2)+1:1;div.style.paddingLeft=(lvl*12)+"px";div.textContent=item.label;div.dataset.pageIndex=item.page_index;div.dataset.index=i;div.addEventListener("click",async function(){const pi=parseInt(this.dataset.pageIndex);if(!isNaN(pi)&&pi>=0&&pi<tp)await renderPage(pi)});tocList.appendChild(div)})}
async function getFullText(){if(tp===0)return ct.textContent||"";let all=[];let cached=true;for(let i=0;i<tp;i++){if(pc[i]!==undefined)all.push(pc[i]);else{cached=false;break}}if(cached)return all.join("\n\n");try{const r=await fetch(`/api/rfc/${curRFC}?translate=${curT}`);if(r.ok){const d=await r.json(),pages=d.pages||[];pages.forEach((t,i)=>{pc[i]=t});return pages.join("\n\n")}}catch(e){console.error("getFull fail:",e)}return ct.textContent||""}
function copyText(t){if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(()=>st("✅ 已复制到剪贴板")).catch(()=>fallback(t))}else fallback(t)}
function fallback(t){const ta=document.createElement("textarea");ta.value=t;ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();try{document.execCommand("copy");st("✅ 已复制到剪贴板")}catch{st("❌ 复制失败")}document.body.removeChild(ta)}
function dlText(t,nm){const blob=new Blob([t],{type:"text/plain;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=nm;document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(url);st("⬇️ 下载完成")}
async function queryRfc(num,trans,page){sl(trans?"正在查询并翻译...":"正在查询...");const pp=(page!==undefined&&page>=0)?page:0;try{const r=await fetch(`/api/rfc/${num}?translate=${trans}&page=${pp}`);if(!r.ok){const t=await r.text();let dt=t;try{dt=JSON.parse(t).detail||t}catch{}throw new Error(dt||`请求失败 (${r.status})`)}
const d=await r.json();if(!d.content||!d.content.trim())throw new Error("返回内容为空");curRFC=num;curT=trans;const u=new URL(window.location);u.searchParams.set("rfc",num);if(trans)u.searchParams.set("translate","1");else u.searchParams.delete("translate");if(pp>0)u.searchParams.set("page",String(pp));else u.searchParams.delete("page");window.history.replaceState({rfc:num,translate:trans,page:pp},"",u);showResult(d)}
catch(e){showError(e.message||"查询失败，请检查网络连接");console.error("err:",e)}}

function handleRfcLink(e){const link=e.target.closest(".rfc-link, .rfc-link-inline");if(link){e.preventDefault();const n=link.dataset.rfc;if(n){input.value=n;queryRfc(n,tick.checked)}}}
metaBar.addEventListener("click",handleRfcLink);ce.addEventListener("click",handleRfcLink);
form.addEventListener("submit",async function(e){e.preventDefault();const n=input.value.trim();if(!n){showError("请输入 RFC 编号");return}const c=n.replace(/^[rR][fF][cC]\s*/g,"").trim();if(!/^\d+$/.test(c)){showError("RFC 编号必须为数字");return}await queryRfc(c,tick.checked)})
async function goP(){if(cp>0)await renderPage(cp-1)}async function goN(){if(cp<tp-1)await renderPage(cp+1)}async function goF(){if(tp>0)await renderPage(0)}async function goL(){if(tp>0)await renderPage(tp-1)}
pP.addEventListener("click",goP);pPb.addEventListener("click",goP);pN.addEventListener("click",goN);pNb.addEventListener("click",goN);pF.addEventListener("click",goF);pFb.addEventListener("click",goF);pL.addEventListener("click",goL);pLb.addEventListener("click",goL)
document.addEventListener("keydown",function(e){if(e.target===input){if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();tick.checked=!tick.checked;form.requestSubmit()}return}
if(e.key==="ArrowLeft"&&tp>0)goP();if(e.key==="ArrowRight"&&tp>0)goN()})
copyBtn.addEventListener("click",async function(){const t=await getFullText();if(t)copyText(t)})
dlBtn.addEventListener("click",async function(){const t=await getFullText(),num=rn.textContent;if(t&&num)dlText(t,`rfc${num}${curT?"-zh.txt":".txt"}`)})
clearBtn.addEventListener("click",function(){result.classList.add("hidden");err.classList.add("hidden");ph.classList.remove("hidden");input.value="";input.focus();lastData=null;pc={};toc=[];cp=0;tp=0;curRFC="";curT=false;tocList.innerHTML='<div class="toc-empty">输入 RFC 编号查询后将显示目录</div>';const u=new URL(window.location);u.searchParams.delete("rfc");u.searchParams.delete("translate");u.searchParams.delete("page");window.history.replaceState({},"",u)})
const up=new URLSearchParams(window.location.search),urlRfc=up.get("rfc")||up.get("rfc-number"),urlTr=up.get("translate"),urlP=up.get("page"),urlPi=(urlP&&/^\d+$/.test(urlP))?parseInt(urlP,10):0
if(urlRfc&&/^\d+$/.test(urlRfc)){input.value=urlRfc;if(urlTr==="1")tick.checked=true;queryRfc(urlRfc,urlTr==="1",urlPi)}else input.focus()
console.log("RFC-Site loaded 🚀 v8 compact")
})()
