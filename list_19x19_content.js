(function(){
  const TAG = '[19x19-LIST]';
  if (!/\/engine\/live/.test(location.pathname)) return;
  const log = (...args) => { try { console.log(TAG, ...args); } catch(e) {} };
  const warn = (...args) => { try { console.warn(TAG, ...args); } catch(e) {} };

  /* ── Simplified-Chinese → Japanese conversion ── */
  const SC2JA = {
    '辽':'遼','广':'広','优':'優','张':'張','许':'許','赵':'趙',
    '长':'長','马':'馬','飞':'飛','铃':'鈴','冈':'岡','岛':'島',
    '丰':'豊','勋':'勲','濑':'瀬','关':'関','亚':'亜','仓':'倉',
    '义':'義','鸟':'鳥','刘':'劉','吕':'呂','齐':'斉','凤':'鳳',
    '华':'華','东':'東','龙':'竜','达':'達','远':'遠','边':'辺',
    '见':'見','杰':'傑','谢':'謝','韩':'韓','鱼':'魚','阳':'陽',
    '银':'銀','归':'帰','纪':'紀','伟':'偉','黑':'黒','乐':'楽',
    '头':'頭','单':'単','级':'級','门':'門','风':'風','洁':'潔',
    '维':'維','杨':'楊','兰':'蘭','游':'遊','卢':'盧','樱':'桜',
    '战':'戦','圣':'聖','赛':'賽','决':'決','环':'環','预':'預',
    '强':'強','围':'囲','选':'選','轮':'輪','进':'進','胜':'勝',
    '负':'負','盘':'盤','终':'終','结':'結','组':'組','联':'聯',
    '团':'団','连':'連','经':'経','历':'歴','时':'時','间':'間',
    '开':'開','实':'実','对':'対','让':'譲','谱':'譜','记':'記',
    '观':'観','场':'場','阶':'階','际':'際','业':'業',
    '师':'師','术':'術','权':'権','桥':'橋','统':'統','练':'練',
    '转':'転','质':'質','资':'資','领':'領','难':'難','验':'験',
    '馆':'館','陆':'陸','铁':'鉄','发':'発','综':'綜','编':'編',
    '续':'続','规':'規','设':'設','语':'語','读':'読','论':'論',
    '产':'産','专':'専','样':'様','极':'極','调':'調','动':'動',
    '变':'変','传':'伝','价':'価','创':'創','导':'導','备':'備',
    '护':'護','报':'報','择':'択','据':'拠','满':'満','热':'熱',
    '现':'現','县':'県','职':'職','补':'補','费':'費','车':'車',
    '闻':'聞','陈':'陳','险':'険','颜':'顔','无':'無','书':'書',
    '乡':'郷','习':'習','卫':'衛','举':'挙','众':'衆','则':'則',
    '势':'勢','图':'図','园':'園','圆':'円','坚':'堅','复':'復',
    '奖':'奨','夺':'奪','废':'廃','态':'態','总':'総',
    '损':'損','换':'換','显':'顕','晓':'暁','检':'検',
    '济':'済','灾':'災','础':'礎','类':'類','绘':'絵','罗':'羅',
    '艺':'芸','药':'薬','蓝':'藍','虽':'雖','贝':'貝','贡':'貢',
    '贤':'賢','贸':'貿','软':'軟','载':'載','迁':'遷','适':'適',
    '钢':'鋼','钟':'鐘','错':'錯','镇':'鎮','隐':'隠',
    '项':'項','须':'須','顿':'頓','饭':'飯','驻':'駐',
  };
  const GO_TERMS = [
    ['循環圈', 'リーグ'], ['本賽', '本戦'], ['預賽', '予選'],
    ['半決賽', '準決勝'], ['挑戦賽', '挑戦手合'], ['淘汰賽', 'トーナメント'],
    ['附加賽', 'プレーオフ'], ['決定賽', '決定戦'], ['決賽', '決勝'],
    ['7番棋', '七番勝負'], ['5番棋', '五番勝負'], ['3番棋', '三番勝負'],
  ];
  function toJapanese(text) {
    if (!text || typeof text !== 'string') return text || '';
    let s = '';
    for (const ch of text) { s += SC2JA[ch] || ch; }
    for (const [from, to] of GO_TERMS) { s = s.split(from).join(to); }
    s = s.replace(/第?(\d+)期日本/g, '第$1期');
    s = s.replace(/日本/g, '');
    s = s.replace(/第?(\d+)輪/g, '第$1回戦');
    s = s.replace(/(\d+)強賽?/g, 'ベスト$1');
    s = s.replace(/第?(\d+)局/g, '第$1局');
    return s;
  }

  const PANEL_ID = 'nihonkiin-19x19-dl-panel';
  const TOGGLE_ID = 'nihonkiin-19x19-dl-toggle';

  function createPanel() {
    if (document.getElementById(PANEL_ID)) return;
    const toggle = document.createElement('button');
    toggle.id = TOGGLE_ID;
    toggle.textContent = 'SGF一括DL';
    Object.assign(toggle.style, {
      position: 'fixed', bottom: '12px', right: '12px', zIndex: 999999,
      padding: '8px 14px', background: '#1e88e5', color: '#fff',
      border: 'none', borderRadius: '6px', fontSize: '14px',
      cursor: 'pointer', boxShadow: '0 2px 6px rgba(0,0,0,0.3)'
    });
    const panel = document.createElement('div');
    panel.id = PANEL_ID;
    Object.assign(panel.style, {
      position: 'fixed', bottom: '52px', right: '12px', zIndex: 999998,
      width: '380px', maxHeight: '500px', overflowY: 'auto',
      background: '#1a1a2e', color: '#eee', border: '1px solid #444',
      borderRadius: '8px', padding: '8px', fontSize: '12px',
      display: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.4)'
    });
    panel.innerHTML = '<div style="text-align:center;padding:8px">読み込み中...</div>';
    toggle.addEventListener('click', () => {
      const visible = panel.style.display !== 'none';
      panel.style.display = visible ? 'none' : 'block';
      if (!visible) loadGames(panel);
    });
    document.documentElement.appendChild(panel);
    document.documentElement.appendChild(toggle);
  }

  function loadGames(panel) {
    panel.innerHTML = '<div style="text-align:center;padding:8px">読み込み中...</div>';
    chrome.runtime.sendMessage({ type: 'fetch-19x19-live-games' }, (resp) => {
      const err = chrome.runtime.lastError;
      if (err || !resp || !resp.ok) {
        const msg = err ? err.message : (resp && resp.error ? resp.error : 'unknown');
        panel.innerHTML = '<div style="color:#f66;padding:8px">取得失敗: ' + msg + '</div>';
        return;
      }
      renderGames(panel, resp.live || [], resp.history || []);
    });
  }

  function renderGames(panel, live, history) {
    let html = '';
    if (live.length > 0) {
      html += '<div style="font-weight:bold;padding:4px 0;color:#4fc3f7;border-bottom:1px solid #333">LIVE</div>';
      for (const g of live) html += gameRow(g);
    }
    if (history.length > 0) {
      html += '<div style="font-weight:bold;padding:4px 0;margin-top:8px;color:#aaa;border-bottom:1px solid #333">HISTORY</div>';
      for (const g of history) html += gameRow(g);
    }
    if (!live.length && !history.length) {
      html = '<div style="padding:8px;text-align:center">対局がありません</div>';
    }
    const allBtn = (live.length + history.length > 1)
      ? '<div style="text-align:center;padding:6px 0"><button id="dl-all-19x19" style="padding:4px 12px;background:#ff9800;color:#fff;border:none;border-radius:4px;font-size:12px;cursor:pointer">全てDL</button></div>'
      : '';
    panel.innerHTML = allBtn + html;
    panel.querySelectorAll('.dl-19x19-btn').forEach(btn => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        downloadOne(btn);
      });
    });
    const allDlBtn = panel.querySelector('#dl-all-19x19');
    if (allDlBtn) {
      allDlBtn.addEventListener('click', () => downloadAll(panel));
    }
  }

  function downloadOne(btn) {
    const liveId = btn.dataset.liveid;
    btn.disabled = true;
    const orig = btn.textContent;
    btn.textContent = '...';
    chrome.runtime.sendMessage({ type: 'download-sgf-19x19-live', liveId }, (resp) => {
      const err = chrome.runtime.lastError;
      if (err || !resp || !resp.ok) {
        warn('download failed', liveId, err || resp);
        btn.textContent = 'ERR';
        setTimeout(() => { btn.textContent = orig; btn.disabled = false; }, 1600);
      } else {
        log('downloaded', liveId);
        btn.textContent = 'OK';
        btn.style.background = '#4caf50';
        setTimeout(() => { btn.textContent = orig; btn.style.background = '#1e88e5'; btn.disabled = false; }, 1500);
      }
    });
  }

  function downloadAll(panel) {
    const btns = Array.from(panel.querySelectorAll('.dl-19x19-btn'));
    let delay = 0;
    for (const btn of btns) {
      if (btn.disabled) continue;
      setTimeout(() => downloadOne(btn), delay);
      delay += 500;
    }
  }

  function gameRow(g) {
    const status = g.gameResult || (g.moveNum + '\u624B\u76EE');
    const dot = g.status === 'live' ? '<span style="color:#f44336">\u25CF </span>' : '';
    return '<div style="display:flex;align-items:center;justify-content:space-between;padding:4px 2px;border-bottom:1px solid #222">'
      + '<div style="flex:1;min-width:0;overflow:hidden">'
      + '<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11px;color:#888">' + g.date + ' ' + toJapanese(g.name) + '</div>'
      + '<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + dot + toJapanese(g.pb) + ' vs ' + toJapanese(g.pw) + ' <span style="color:#666">' + status + '</span></div>'
      + '</div>'
      + '<button class="dl-19x19-btn" data-liveid="' + g.liveId + '" style="flex-shrink:0;margin-left:6px;padding:3px 10px;background:#1e88e5;color:#fff;border:none;border-radius:4px;font-size:11px;cursor:pointer">DL</button>'
      + '</div>';
  }

  function init() {
    log('init', location.href);
    createPanel();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
