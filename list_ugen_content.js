(function(){
  const TAG = '[U-GEN-LIST]';

  function log(){ try { console.log(TAG, ...arguments); } catch (e) {} }
  function warn(){ try { console.warn(TAG, ...arguments); } catch (e) {} }

  function findEntries(){
    return Array.from(document.querySelectorAll('div.no[id^="CList"]'));
  }

  function parseSno(el){
    if (!el || !el.id) return null;
    const m = el.id.match(/CList(\d+)/);
    return m ? parseInt(m[1], 10) : null;
  }

  function ensureButton(entry){
    const container = entry.querySelector('.live_list') || entry;
    if (!container || container.querySelector('.nihonkiin-list-dl')) return;
    const sno = parseSno(entry);
    if (sno === null) return;
    if (!container.style.position) container.style.position = 'relative';
    const btn = document.createElement('button');
    btn.className = 'nihonkiin-list-dl';
    btn.textContent = 'DL';
    Object.assign(btn.style, {
      position: 'absolute',
      top: '4px',
      right: '4px',
      zIndex: 9999,
      padding: '4px 8px',
      background: '#1e88e5',
      color: '#fff',
      border: 'none',
      borderRadius: '4px',
      fontSize: '12px',
      cursor: 'pointer'
    });
    const stopAll = (ev) => { try { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); } catch (e) {} };
    ['click','mousedown','mouseup','touchstart','touchend'].forEach(type => {
      btn.addEventListener(type, stopAll, true);
    });
    btn.addEventListener('click', (ev) => {
      stopAll(ev);
      handleClick(btn, sno);
    }, true);
    container.appendChild(btn);
  }

  function handleClick(btn, sno){
    const original = btn.textContent;
    btn.disabled = true;
    btn.textContent = '処理中';
    chrome.runtime.sendMessage({ type: 'download-sgf-ugen', sno }, (resp) => {
      const err = chrome.runtime.lastError;
      if (err || !resp || !resp.ok){
        const message = err ? err.message : (resp && resp.error ? resp.error : 'unknown');
        warn('download failed', message);
        btn.textContent = 'ERR';
        setTimeout(() => { btn.textContent = original; btn.disabled = false; }, 1600);
        return;
      }
      btn.textContent = 'OK';
      setTimeout(() => { btn.textContent = original; btn.disabled = false; }, 1200);
    });
  }

  function enhance(){
    const entries = findEntries();
    log('enhance entries', entries.length, location.href);
    entries.forEach(ensureButton);
  }

  function init(){
    log('init', location.href);
    enhance();
    const obs = new MutationObserver(() => enhance());
    obs.observe(document.documentElement, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
