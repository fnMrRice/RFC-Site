/* RFC-Site 精简样式 */
:root {
--primary:#2563eb;--primary-hover:#1d4ed8;--primary-light:#dbeafe;
--bg:#f0f4f8;--surface:#fff;--border:#e2e8f0;--text:#1e293b;
--text-secondary:#64748b;--text-muted:#94a3b8;--error:#ef4444;
--error-bg:#fef2f2;--radius:12px;--radius-sm:8px;
--shadow:0 1px 3px rgba(0,0,0,.08);--shadow-lg:0 4px 16px rgba(0,0,0,.1);
--transition:.2s ease;
}
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans SC',sans-serif;background:var(--bg);color:var(--text);line-height:1.6;min-height:100vh}
.container{max-width:1200px;margin:0 auto;padding:32px 20px}
header{text-align:center;margin-bottom:32px}
header h1{font-size:1.75rem;font-weight:700;color:var(--text);margin-bottom:6px}
.subtitle{color:var(--text-secondary);font-size:.95rem}

/* 表单 */
#rfc-form{background:var(--surface);border-radius:var(--radius);padding:24px;box-shadow:var(--shadow);margin-bottom:20px}
.input-group{margin-bottom:16px}
.input-group label{display:block;font-weight:600;font-size:.9rem;color:var(--text-secondary);margin-bottom:8px}
.input-row{display:flex;gap:10px}
#rfc-number{flex:1;padding:10px 14px;font-size:1.05rem;border:2px solid var(--border);border-radius:var(--radius-sm);outline:none;transition:border-color var(--transition),box-shadow var(--transition);font-family:inherit}
#rfc-number:focus{border-color:var(--primary);box-shadow:0 0 0 3px var(--primary-light)}
#rfc-number::placeholder{color:var(--text-muted)}
#submit-btn{padding:10px 24px;font-size:1rem;font-weight:600;background:var(--primary);color:#fff;border:none;border-radius:var(--radius-sm);cursor:pointer;transition:background var(--transition);white-space:nowrap}
#submit-btn:hover{background:var(--primary-hover)}
#submit-btn:active{transform:scale(.97)}
#submit-btn:disabled{opacity:.6;cursor:not-allowed;transform:none}
.checkbox-label{display:inline-flex;align-items:center;gap:8px;cursor:pointer;font-size:.95rem;color:var(--text-secondary);user-select:none}
.checkbox-label input{width:18px;height:18px;accent-color:var(--primary);cursor:pointer}

/* 加载 */
.loading{display:flex;align-items:center;justify-content:center;gap:12px;padding:40px;background:var(--surface);border-radius:var(--radius);box-shadow:var(--shadow);margin-bottom:20px;color:var(--text-secondary);font-size:1rem}
.spinner{width:24px;height:24px;border:3px solid var(--border);border-top:3px solid var(--primary);border-radius:50%;animation:spin .8s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}

/* 结果 */
#result{background:var(--surface);border-radius:var(--radius);box-shadow:var(--shadow);margin-bottom:20px;overflow:hidden}
.meta-bar{background:#f8fafc;padding:14px 20px;border-bottom:1px solid var(--border);font-size:.88rem;line-height:1.7;color:var(--text-secondary)}
.meta-row{margin-bottom:3px}
.meta-item{margin-right:16px;white-space:nowrap}
.meta-title{display:block;font-size:1rem;font-weight:600;color:var(--text);margin-bottom:4px;white-space:normal}
.rel-row{white-space:normal;line-height:1.8}
.status-badge{display:inline-block;padding:1px 8px;border-radius:4px;font-size:.78rem;font-weight:600;text-transform:uppercase;letter-spacing:.3px}
.status-proposed-standard{background:#fef3c7;color:#92400e}
.status-draft-standard,.status-best-current-practice{background:#e0e7ff;color:#3730a3}
.status-standard{background:#d1fae5;color:#065f46}
.status-informational{background:#e0f2fe;color:#075985}
.status-experimental{background:#fce7f3;color:#9d174d}
.status-historic{background:#f3f4f6;color:#4b5563}
.errata-badge{color:#dc2626;font-weight:600}
.obsolete-badge{display:inline-block;padding:2px 8px;border-radius:4px;font-size:.75rem;font-weight:700;background:#fef2f2;color:#dc2626;border:1px solid #fecaca;margin-left:8px;vertical-align:middle}
.rfc-link{color:var(--primary);text-decoration:none;font-weight:600;cursor:pointer}
.rfc-link:hover,.rfc-link-inline:hover{color:var(--primary-hover);text-decoration:underline}
.rfc-link-inline{color:var(--primary);text-decoration:none;font-weight:500;cursor:pointer}

.result-header{display:flex;align-items:center;justify-content:space-between;padding:14px 20px;border-bottom:1px solid var(--border);background:#fafbfc}
.result-header h2{font-size:1.1rem;font-weight:700;color:var(--primary)}
.result-actions{display:flex;gap:6px}
.icon-btn{padding:6px 12px;font-size:.85rem;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-sm);cursor:pointer;color:var(--text-secondary);transition:all var(--transition)}
.icon-btn:hover{background:var(--primary-light);border-color:var(--primary);color:var(--primary)}

/* 双栏 */
.result-body{display:flex;min-height:500px}
.result-toc{width:240px;min-width:240px;border-right:1px solid var(--border);background:#fafbfc;display:flex;flex-direction:column}
.toc-title{padding:12px 14px;font-size:.9rem;font-weight:700;color:var(--text);border-bottom:1px solid var(--border);background:#f8fafc}
.toc-list{flex:1;overflow-y:auto;padding:4px 0}
.toc-list .toc-empty{padding:20px 14px;text-align:center;color:var(--text-muted);font-size:.85rem}
.toc-list .toc-item{padding:6px 14px;font-size:.84rem;color:var(--text-secondary);cursor:pointer;transition:background var(--transition),color var(--transition);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-left:3px solid transparent}
.toc-list .toc-item:hover{background:var(--primary-light);color:var(--primary)}
.toc-list .toc-item.toc-active{color:var(--primary);font-weight:600;background:#eff6ff;border-left-color:var(--primary)}
.result-content-area{flex:1;display:flex;flex-direction:column;min-width:0}

/* 分页 */
.page-nav{display:flex;align-items:center;justify-content:center;gap:12px;padding:10px 16px;background:#f8fafc;border-bottom:1px solid var(--border)}
#page-nav-bottom{border-top:1px solid var(--border);border-bottom:none}
.page-indicator{font-size:.88rem;color:var(--text-secondary);font-weight:500;min-width:120px;text-align:center}
.page-nav .icon-btn{padding:6px 14px;font-size:.85rem}
.page-nav .icon-btn:disabled{opacity:.4;cursor:not-allowed}

/* 内容 */
.rfc-content{padding:24px;font-family:'JetBrains Mono','Fira Code',Consolas,monospace;font-size:.85rem;line-height:1.55;white-space:pre-wrap;word-wrap:break-word;overflow-x:auto;flex:1;color:var(--text);min-height:400px}
.rfc-content code{font-family:inherit}
.rfc-content::-webkit-scrollbar{width:8px;height:8px}
.rfc-content::-webkit-scrollbar-track{background:transparent}
.rfc-content::-webkit-scrollbar-thumb{background:var(--border);border-radius:4px}
.rfc-content::-webkit-scrollbar-thumb:hover{background:var(--text-muted)}

/* 错误/占位/Toast */
.error{background:var(--error-bg);color:var(--error);padding:16px 20px;border-radius:var(--radius);border:1px solid #fecaca;margin-bottom:20px;font-size:.95rem}
.placeholder{text-align:center;padding:60px 20px;color:var(--text-muted)}
.placeholder-icon{font-size:4rem;margin-bottom:16px;opacity:.6}
.placeholder p{font-size:1.1rem;margin-bottom:8px}
.placeholder-hint{font-size:.9rem!important;color:var(--text-muted)}
.toast{position:fixed;bottom:30px;left:50%;transform:translateX(-50%);background:#1e293b;color:#fff;padding:12px 24px;border-radius:var(--radius-sm);font-size:.9rem;box-shadow:var(--shadow-lg);z-index:1000;animation:toast-in .3s ease}
@keyframes toast-in{from{opacity:0;transform:translateX(-50%) translateY(20px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}

footer{text-align:center;padding-top:24px;color:var(--text-muted);font-size:.85rem}
footer a{color:var(--primary);text-decoration:none}
footer a:hover{text-decoration:underline}
footer kbd{background:#e2e8f0;padding:1px 5px;border-radius:3px;font-size:.8rem;font-family:inherit;border:1px solid #cbd5e1}

.hidden{display:none!important}

@media(max-width:768px){
.container{padding:16px 12px}
header h1{font-size:1.35rem}
.input-row{flex-direction:column}
#submit-btn{width:100%}
.result-body{flex-direction:column;min-height:auto}
.result-toc{width:100%;min-width:auto;max-height:200px;border-right:none;border-bottom:1px solid var(--border)}
.result-header{flex-direction:column;gap:10px;align-items:flex-start}
.result-actions{width:100%;justify-content:flex-start;flex-wrap:wrap}
.meta-item{white-space:normal;display:inline-block;margin-bottom:2px}
.rfc-content{font-size:.8rem;padding:14px}
.page-nav{gap:8px;flex-wrap:wrap}
.page-indicator{min-width:auto;font-size:.8rem}
}
