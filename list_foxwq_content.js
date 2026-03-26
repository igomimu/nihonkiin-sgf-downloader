(function(){
  const TAG = '[FOXWQ-LIST]';
  if (!/\/qipu/.test(location.pathname)) return;
  if (/\/qipu\/newlist\/id\//.test(location.pathname)) return;
  const log = (...args) => { try { console.log(TAG, ...args); } catch(e) {} };
  const warn = (...args) => { try { console.warn(TAG, ...args); } catch(e) {} };

  const PANEL_ID = 'foxwq-dl-panel';
  const TOGGLE_ID = 'foxwq-dl-toggle';

  function getGameLinks(){
    const links = Array.from(document.querySelectorAll('a[href*="/qipu/newlist/id/"]'));
    const seen = new Set();
    const games = [];
    for (const a of links){
      const m = a.href.match(/\/qipu\/newlist\/id\/(\d+)\.html/);
      if (!m) continue;
      const qipuId = m[1];
      if (seen.has(qipuId)) continue;
      seen.add(qipuId);
      const title = (a.textContent || '').trim();
      const row = a.closest('tr');
      const dateCell = row ? row.querySelector('td:last-child') : null;
      const date = dateCell ? (dateCell.textContent || '').trim() : '';
      games.push({ qipuId, title, date, url: a.href });
    }
    return games;
  }

  function createPanel(){
    if (document.getElementById(PANEL_ID)) return;
    const toggle = document.createElement('button');
    toggle.id = TOGGLE_ID;
    toggle.textContent = 'SGF一括DL';
    Object.assign(toggle.style, {
      position:'fixed', bottom:'12px', right:'12px', zIndex:999999,
      padding:'8px 14px', background:'#e53935', color:'#fff',
      border:'none', borderRadius:'6px', fontSize:'14px',
      cursor:'pointer', boxShadow:'0 2px 6px rgba(0,0,0,0.3)',
      fontWeight:'bold'
    });

    const panel = document.createElement('div');
    panel.id = PANEL_ID;
    Object.assign(panel.style, {
      position:'fixed', bottom:'52px', right:'12px', zIndex:999998,
      width:'420px', maxHeight:'500px', overflowY:'auto',
      background:'#1a1a2e', color:'#eee', border:'1px solid #444',
      borderRadius:'8px', padding:'8px', fontSize:'12px',
      display:'none', boxShadow:'0 4px 12px rgba(0,0,0,0.4)'
    });

    toggle.addEventListener('click', () => {
      const visible = panel.style.display !== 'none';
      panel.style.display = visible ? 'none' : 'block';
      if (!visible) renderGames(panel);
    });
    document.documentElement.appendChild(panel);
    document.documentElement.appendChild(toggle);
  }

  function renderGames(panel){
    const games = getGameLinks();
    if (games.length === 0){
      panel.innerHTML = '<div style="padding:8px;text-align:center">棋譜リンクが見つかりません</div>';
      return;
    }
    let html = '<div style="text-align:center;padding:6px 0">'
      + '<button id="dl-all-foxwq" style="padding:4px 12px;background:#ff9800;color:#fff;border:none;border-radius:4px;font-size:12px;cursor:pointer;font-weight:bold">全てDL (' + games.length + '局)</button>'
      + ' <span id="foxwq-dl-progress" style="color:#aaa;font-size:11px;margin-left:8px"></span>'
      + '</div>';
    for (const g of games){
      html += '<div style="display:flex;align-items:center;justify-content:space-between;padding:4px 2px;border-bottom:1px solid #222">'
        + '<div style="flex:1;min-width:0;overflow:hidden">'
        + '<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11px;color:#888">' + escHtml(g.date) + '</div>'
        + '<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11px">' + escHtml(g.title) + '</div>'
        + '</div>'
        + '<button class="dl-foxwq-btn" data-url="' + escHtml(g.url) + '" data-qipuid="' + g.qipuId + '" style="flex-shrink:0;margin-left:6px;padding:3px 10px;background:#e53935;color:#fff;border:none;border-radius:4px;font-size:11px;cursor:pointer">DL</button>'
        + '</div>';
    }
    panel.innerHTML = html;
    panel.querySelectorAll('.dl-foxwq-btn').forEach(btn => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        downloadOne(btn);
      });
    });
    const allBtn = panel.querySelector('#dl-all-foxwq');
    if (allBtn) allBtn.addEventListener('click', () => downloadAll(panel));
  }

  function escHtml(s){ return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

  function downloadOne(btn){
    const url = btn.dataset.url;
    btn.disabled = true;
    const orig = btn.textContent;
    btn.textContent = '...';
    chrome.runtime.sendMessage({ type:'download-sgf-foxwq', url }, (resp) => {
      const err = chrome.runtime.lastError;
      if (err || !resp || !resp.ok){
        warn('download failed', url, err || resp);
        btn.textContent = 'ERR';
        btn.style.background = '#f44336';
        setTimeout(() => { btn.textContent = orig; btn.style.background = '#e53935'; btn.disabled = false; }, 2000);
      } else {
        log('downloaded', url);
        btn.textContent = 'OK';
        btn.style.background = '#4caf50';
        setTimeout(() => { btn.textContent = orig; btn.style.background = '#e53935'; btn.disabled = false; }, 1500);
      }
    });
  }

  function downloadAll(panel){
    const btns = Array.from(panel.querySelectorAll('.dl-foxwq-btn'));
    const progress = panel.querySelector('#foxwq-dl-progress');
    let done = 0;
    let delay = 0;
    for (const btn of btns){
      if (btn.disabled) continue;
      setTimeout(() => {
        const origClick = () => {
          downloadOne(btn);
          done++;
          if (progress) progress.textContent = done + '/' + btns.length;
        };
        origClick();
      }, delay);
      delay += 800;
    }
  }

  function init(){
    log('init', location.href);
    createPanel();
  }
  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
