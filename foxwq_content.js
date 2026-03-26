(function(){
  const TAG = '[FOXWQ-SGF]';
  if (!/\/qipu\/newlist\/id\//.test(location.pathname)) return;
  const log = (...args) => { try { console.log(TAG, ...args); } catch(e) {} };
  const warn = (...args) => { try { console.warn(TAG, ...args); } catch(e) {} };

  const BTN_ID = 'foxwq-sgf-dl-btn';

  function extractSgfFromPage(){
    const container = document.getElementById('player-container');
    if (!container) return null;
    const text = container.textContent || '';
    const start = text.indexOf('(;');
    if (start === -1) return null;
    // Extract all text from (;  — textContent won't have HTML entities
    let sgf = text.slice(start).trim();
    // Fix unbalanced parentheses (bracket-aware)
    let openCount = 0, closeCount = 0, inBracket = false;
    for (let i = 0; i < sgf.length; i++){
      const ch = sgf[i];
      if (inBracket){
        if (ch === '\\' && i + 1 < sgf.length){ i++; continue; }
        if (ch === ']') inBracket = false;
        continue;
      }
      if (ch === '['){ inBracket = true; continue; }
      if (ch === '(') openCount++;
      else if (ch === ')') closeCount++;
    }
    if (openCount > closeCount) sgf += ')'.repeat(openCount - closeCount);
    if (!sgf.startsWith('(;') || sgf.length < 50) return null;
    return sgf;
  }

  function sanitize(s){ return (s||'').replace(/[\/:*?"<>|\n\r\t]+/g, '_').trim() || 'unknown'; }

  function buildFilename(sgf){
    const head = String(sgf||'').slice(0,1000);
    const get = (k) => { const m = head.match(new RegExp('\\b'+k+'\\[([^\\]]*)\\]')); return m ? m[1] : ''; };
    const dtRaw = get('DT');
    const m = dtRaw.match(/(\d{4})[-\/.]?(\d{2})[-\/.]?(\d{2})/);
    const dt = m ? `${m[1]}-${m[2]}-${m[3]}` : new Date().toISOString().slice(0,10);
    const ev = sanitize(get('GN') || get('EV') || 'Event');
    const pb = sanitize(get('PB') || 'Black');
    const pw = sanitize(get('PW') || 'White');
    return `foxwq_sgf/${dt}_${ev}_${pb}_vs_${pw}.sgf`;
  }

  function cleanSgf(sgf){
    return sgf
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&nbsp;/g, ' ')
      .replace(/\r\n/g, '\n');
  }

  async function handleClick(){
    let sgf = extractSgfFromPage();
    if (!sgf || sgf.length < 50){
      alert('SGFの取得に失敗しました。ページの読み込みを待ってからリトライしてください。');
      return;
    }
    sgf = cleanSgf(sgf);
    const filename = buildFilename(sgf);
    chrome.runtime.sendMessage({ type:'download-sgf', sgf, filename, saveAs: true }, (resp) => {
      const err = chrome.runtime.lastError;
      if (err || !resp || !resp.ok){
        const message = err ? err.message : (resp && resp.error ? resp.error : 'unknown');
        warn('download failed', message);
        alert('SGFの保存に失敗しました: ' + message);
      } else {
        log('download started', resp.downloadId);
      }
    });
  }

  function ensureButton(){
    if (document.getElementById(BTN_ID)) return;
    const btn = document.createElement('button');
    btn.id = BTN_ID;
    btn.textContent = 'SGF保存';
    Object.assign(btn.style, {
      position:'fixed', top:'12px', right:'12px', zIndex:999999,
      padding:'8px 14px', background:'#e53935', color:'#fff',
      border:'none', borderRadius:'6px', fontSize:'14px',
      cursor:'pointer', boxShadow:'0 2px 6px rgba(0,0,0,0.3)',
      fontWeight:'bold'
    });
    btn.addEventListener('click', handleClick);
    document.documentElement.appendChild(btn);
  }

  function init(){
    log('init', location.href);
    ensureButton();
    const obs = new MutationObserver(() => ensureButton());
    obs.observe(document.documentElement, {childList:true, subtree:true});
  }
  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg && msg.type === 'fetch-sgf-now'){
      let sgf = extractSgfFromPage();
      if (sgf && sgf.length > 50){
        sgf = cleanSgf(sgf);
        const filename = buildFilename(sgf);
        sendResponse({ ok:true, sgf, filename, source:'foxwq' });
      } else {
        sendResponse({ ok:false, error:'sgf_not_found' });
      }
      return false;
    }
  });
})();
