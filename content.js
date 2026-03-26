(function(){
  const TAG = '[SGF-DL]';
  if (!isTargetPage()) return;
  function isTargetPage(){
    const href = location.href;
    if (/u-gen\.nihonkiin\.or\.jp\/kifu_new\/live\/viewer/.test(href)) return true;
    if (/19x19\.com\/engine\/live/.test(href)) return true;
    if (/\.19x19\.com\/engine\/live/.test(href)) return true;
    return false;
  }

  const BTN_ID = 'nihonkiin-sgf-dl-btn';

  function is19x19View(){
    return /(?:19x19\.com|\.19x19\.com)\/engine\/live/.test(location.href);
  }
  function extract19x19LiveId(){
    const m = location.href.match(/\/engine\/live\/(?:list|view|data)\/(\d+)/);
    return m ? m[1] : null;
  }
  const log = (...args) => { try { console.log(TAG, ...args); } catch (e) {} };
  const warn = (...args) => { try { console.warn(TAG, ...args); } catch (e) {} };

  function sanitize(name){ return (name||'').replace(/[\\/:*?"<>|\n\r\t]+/g, '_').trim() || 'unknown'; }
  function parseTags(sgf){
    const head = String(sgf||'').slice(0,1000);
    const get = (k) => { const m = head.match(new RegExp('\\b'+k+'\\[([^\\]]*)\\]')); return m ? m[1] : ''; };
    const dtRaw = get('DT');
    const m = dtRaw.match(/(\d{4})[-\/.]?(\d{2})[-\/.]?(\d{2})/);
    const dt = m ? `${m[1]}-${m[2]}-${m[3]}` : new Date().toISOString().slice(0,10);
    return { dt, ev:sanitize(get('EV')||'Event'), pb:sanitize(get('PB')||'Black'), pw:sanitize(get('PW')||'White') };
  }
  function buildFilename(sgf){ const {dt,ev,pb,pw}=parseTags(sgf); return `nihonkiin_sgf/${dt}_${ev}_${pb}_vs_${pw}.sgf`; }

  async function tryDomDirect(){
    try{
      const el=document.getElementById('gibo_txt');
      const val=el&&typeof el.value==='string'?el.value:'';
      if(val&&val.startsWith('(')&&val.length>50){
        return { ok:true, sgf:val, source:'dom' };
      }
    }catch(e){ warn('tryDomDirect failed', e); }
    return { ok:false, error:'dom_empty' };
  }

  async function requestMainWorld(){
    return new Promise((resolve)=>{
      chrome.runtime.sendMessage({ type:'compose-sgf-in-main' }, (resp)=>{
        const err = chrome.runtime.lastError;
        if (err) {
          warn('compose-sgf-in-main lastError', err);
          resolve({ ok:false, error: err.message });
          return;
        }
        if (!resp) {
          resolve({ ok:false, error:'no_response' });
          return;
        }
        resolve(resp.ok ? { ok:true, sgf:resp.sgf, source:resp.source||'main' } : { ok:false, error: resp.error || 'unknown' });
      });
    });
  }

  async function fetchSgfDetailed(){
    if (is19x19View()) {
      const liveId = extract19x19LiveId();
      if (liveId) {
        return new Promise((resolve) => {
          chrome.runtime.sendMessage({ type: 'download-sgf-19x19-live', liveId }, (resp) => {
            const err = chrome.runtime.lastError;
            if (err) {
              warn('download-sgf-19x19-live lastError', err);
              resolve({ ok: false, error: err.message });
              return;
            }
            if (resp && resp.ok) {
              resolve({ ok: true, sgf: resp.sgf || '', source: '19x19-api', filenameOverride: resp.filename });
            } else {
              resolve({ ok: false, error: resp && resp.error ? resp.error : 'no_sgf' });
            }
          });
        });
      }
    }
    const dom = await tryDomDirect();
    if (dom.ok) return dom;
    const mainResp = await requestMainWorld();
    if (mainResp.ok) return mainResp;
    warn('SGF fetch failed', mainResp.error);
    return { ok:false, error: mainResp.error || 'no_sgf' };
  }

  async function handleClick(){
    if (is19x19View()) {
      const liveId = extract19x19LiveId();
      if (!liveId) {
        alert('liveIDが見つかりません。ライブ対局ページで実行してください。');
        return;
      }
      chrome.runtime.sendMessage({ type: 'download-sgf-19x19-live', liveId, saveAs: true }, (resp) => {
        const err = chrome.runtime.lastError;
        if (err || !resp || !resp.ok) {
          const message = err ? err.message : (resp && resp.error ? resp.error : 'unknown');
          warn('19x19 download failed', message);
          alert('SGFの保存に失敗しました: ' + message);
        } else {
          log('19x19 download triggered', resp.downloadId);
        }
      });
      return;
    }
    const result = await fetchSgfDetailed();
    if (!result.ok){
      alert('SGFの取得に失敗しました: ' + (result.error || 'unknown'));
      return;
    }
    const filename = buildFilename(result.sgf);
    chrome.runtime.sendMessage({ type:'download-sgf', sgf: result.sgf, filename }, (resp)=>{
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
    if(document.getElementById(BTN_ID)) return;
    const btn=document.createElement('button');
    btn.id=BTN_ID;
    btn.textContent='SGF保存';
    Object.assign(btn.style,{ position:'fixed', top:'12px', right:'12px', zIndex:999999, padding:'8px 12px', background:'#1e88e5', color:'#fff', border:'none', borderRadius:'6px', fontSize:'14px', cursor:'pointer', boxShadow:'0 2px 6px rgba(0,0,0,0.2)' });
    btn.addEventListener('click', handleClick);
    document.documentElement.appendChild(btn);
  }

  function init(){
    ensureButton();
    const obs=new MutationObserver(()=>ensureButton());
    obs.observe(document.documentElement,{childList:true,subtree:true});
  }
  if(document.readyState==='loading'){ document.addEventListener('DOMContentLoaded', init); } else { init(); }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse)=>{
    if(msg&&msg.type==='fetch-sgf-now'){
      fetchSgfDetailed().then((result)=>{
        if(!result.ok){
          sendResponse({ ok:false, error: result.error });
          return;
        }
        const filename = result.filenameOverride || buildFilename(result.sgf);
        sendResponse({ ok:true, sgf: result.sgf, filename, source: result.source });
      });
      return true;
    }
  });
})();
