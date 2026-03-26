const SGF_TAG_REGEX = /([A-Z]{1,2})\[([^\]]*)\]/g;
const DATE_RE = /(\d{4})[-\/.]?(\d{2})[-\/.]?(\d{2})/;
function sanitizeName(input, fallback) {
  const coerced = (input || '').toString();
  const collapsed = coerced.replace(/\s+/g, ' ').trim();
  const safe = collapsed.replace(/[\/:*?"<>|\n\r\t]+/g, '_').replace(/\s+/g, '_');
  return safe || fallback;
}
function extractTag(sgf, tag) {
  const slice = String(sgf || '').slice(0, 1000);
  const pattern = `${tag}[`;
  const idx = slice.indexOf(pattern);
  if (idx === -1) return '';
  const startPos = idx + pattern.length;
  const endPos = slice.indexOf(']', startPos);
  if (endPos === -1) return '';
  return slice.substring(startPos, endPos);
}
function normalizedDate(raw) {
  const m = String(raw || '').match(DATE_RE);
  if (!m) return new Date().toISOString().slice(0, 10);
  return `${m[1]}-${m[2]}-${m[3]}`;
}
function filenameFromSgf(sgf) {
  const dt = normalizedDate(extractTag(sgf, 'DT'));
  const ev = sanitizeName(extractTag(sgf, 'EV'), 'Event');
  const pb = sanitizeName(extractTag(sgf, 'PB'), 'Black');
  const pw = sanitizeName(extractTag(sgf, 'PW'), 'White');
  return `nihonkiin_sgf/${dt}_${ev}_${pb}_vs_${pw}.sgf`;
}
function filenameFromSgfFoxwq(sgf) {
  const dt = normalizedDate(extractTag(sgf, 'DT'));
  const gn = sanitizeName(extractTag(sgf, 'GN'), '');
  const ev = gn || sanitizeName(extractTag(sgf, 'EV'), 'Event');
  const pb = sanitizeName(extractTag(sgf, 'PB'), 'Black');
  const pw = sanitizeName(extractTag(sgf, 'PW'), 'White');
  return `foxwq_sgf/${dt}_${ev}_${pb}_vs_${pw}.sgf`;
}
function triggerDownload(sgfText, filename, saveAs = false) {
  const finalName = filename || filenameFromSgf(sgfText);
  const dataUrl = 'data:application/x-go-sgf;charset=utf-8,' + encodeURIComponent(sgfText);
  return new Promise((resolve, reject) => {
    chrome.downloads.download({ url: dataUrl, filename: finalName, saveAs, conflictAction: 'uniquify' }, (downloadId) => {
      const err = chrome.runtime.lastError;
      if (err || !downloadId) {
        reject(new Error(err ? err.message : 'download_failed'));
      } else {
        resolve({ downloadId, filename: finalName });
      }
    });
  });
}

/* ── Simplified-Chinese → Japanese conversion for 19x19.com ── */
const SC2JA = {
  // Player name characters
  '辽':'遼','广':'広','优':'優','张':'張','许':'許','赵':'趙',
  '长':'長','马':'馬','飞':'飛','铃':'鈴','冈':'岡','岛':'島',
  '丰':'豊','勋':'勲','濑':'瀬','关':'関','亚':'亜','仓':'倉',
  '义':'義','鸟':'鳥','刘':'劉','吕':'呂','齐':'斉','凤':'鳳',
  '华':'華','东':'東','龙':'竜','达':'達','远':'遠','边':'辺',
  '见':'見','杰':'傑','谢':'謝','韩':'韓','鱼':'魚','阳':'陽',
  '银':'銀','归':'帰','纪':'紀','伟':'偉','黑':'黒','乐':'楽',
  '头':'頭','单':'単','级':'級','门':'門','风':'風','洁':'潔',
  '维':'維','杨':'楊','兰':'蘭','游':'遊','卢':'盧','樱':'桜',
  // Tournament & Go terminology
  '战':'戦','圣':'聖','赛':'賽','决':'決','环':'環','预':'預',
  '强':'強','围':'囲','选':'選','轮':'輪','进':'進','胜':'勝',
  '负':'負','盘':'盤','终':'終','结':'結','组':'組','联':'聯',
  '团':'団','连':'連','经':'経','历':'歴','时':'時','间':'間',
  '开':'開','实':'実','对':'対','让':'譲','谱':'譜','记':'記',
  '观':'観','场':'場','阶':'階','际':'際','业':'業',
  // General purpose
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
  ['循環圈', 'リーグ'],
  ['本賽', '本戦'],
  ['預賽', '予選'],
  ['半決賽', '準決勝'],
  ['挑戦賽', '挑戦手合'],
  ['淘汰賽', 'トーナメント'],
  ['附加賽', 'プレーオフ'],
  ['決定賽', '決定戦'],
  ['決賽', '決勝'],
  ['7番棋', '七番勝負'],
  ['5番棋', '五番勝負'],
  ['3番棋', '三番勝負'],
];

function toJapanese(text) {
  if (!text || typeof text !== 'string') return text || '';
  // Step 1: character-by-character SC→JP conversion
  let s = '';
  for (const ch of text) { s += SC2JA[ch] || ch; }
  // Step 2: Go terminology replacement
  for (const [from, to] of GO_TERMS) { s = s.split(from).join(to); }
  // Step 3: format adjustments
  s = s.replace(/第?(\d+)期日本/g, '第$1期');  // add 第, remove 日本
  s = s.replace(/日本/g, '');                    // remove remaining 日本
  s = s.replace(/第?(\d+)輪/g, '第$1回戦');      // N輪 → 第N回戦
  s = s.replace(/(\d+)強賽?/g, 'ベスト$1');      // N強 → ベストN
  s = s.replace(/第?(\d+)局/g, '第$1局');         // N局 → 第N局
  return s;
}

function convert19x19ToSgf(match, movesStr) {
  const boardSize = match.boardSize || 19;
  const moves = movesStr ? movesStr.split(',').map(Number).filter(n => !isNaN(n)) : [];
  const dt = match.startTime
    ? `${match.startTime.date.year}-${String(match.startTime.date.month).padStart(2,'0')}-${String(match.startTime.date.day).padStart(2,'0')}`
    : new Date().toISOString().slice(0, 10);
  let sgf = `(;GM[1]FF[4]CA[UTF-8]AP[Live_Sgf_Downloader]SZ[${boardSize}]`;
  sgf += `EV[${toJapanese(match.name) || 'Event'}]`;
  sgf += `DT[${dt}]`;
  sgf += `PB[${toJapanese(match.pb) || 'Black'}]PW[${toJapanese(match.pw) || 'White'}]`;
  sgf += `KM[${match.komi || 6.5}]`;
  if (match.gameResult) sgf += `RE[${match.gameResult}]`;
  if (match.handicap) sgf += `HA[${match.handicap}]`;
  for (let i = 0; i < moves.length; i++) {
    const num = moves[i];
    const color = (i % 2 === 0) ? 'B' : 'W';
    if (num >= boardSize * boardSize || num < 0) {
      sgf += `;${color}[tt]`;
    } else {
      const row = Math.floor(num / boardSize);
      const col = num % boardSize;
      sgf += `;${color}[${String.fromCharCode(97 + col)}${String.fromCharCode(97 + row)}]`;
    }
  }
  sgf += ')';
  return sgf;
}

function createInactiveTab(url) {
  return new Promise((resolve, reject) => {
    chrome.tabs.create({ url, active: false }, (tab) => {
      const err = chrome.runtime.lastError;
      if (err || !tab) {
        reject(new Error(err ? err.message : 'tab_create_failed'));
      } else {
        resolve(tab);
      }
    });
  });
}
function waitForTabComplete(tabId, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error('tab_load_timeout'));
    }, timeoutMs);
    function listener(id, info) {
      if (id === tabId && info.status === 'complete') {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }
    chrome.tabs.onUpdated.addListener(listener);
  });
}
function sendMessageToTab(tabId, message) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      const err = chrome.runtime.lastError;
      if (err) {
        reject(new Error(err.message || 'sendMessage_failed'));
        return;
      }
      resolve(response);
    });
  });
}
const UGEN_VIEWER_URL = 'https://u-gen.nihonkiin.or.jp/kifu_new/live/viewer.asp';
/* Edge (Chromium) service worker: receives SGF and triggers a download */

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'download-sgf' && typeof msg.sgf === 'string') {
    (async () => {
      try {
        const result = await triggerDownload(msg.sgf, msg.filename, !!msg.saveAs);
        sendResponse({ ok: true, downloadId: result.downloadId, filename: result.filename });
      } catch (e) {
        console.warn('[SGF-DL] download handler exception', e);
        sendResponse({ ok: false, error: e && e.message ? e.message : String(e) });
      }
    })();
    return true;
  }

  if (msg && msg.type === 'compose-sgf-in-main' && sender && sender.tab && sender.tab.id) {
    const tabId = sender.tab.id;
    chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      func: () => {
        const TAG = '[SGF-DL]';
        const toSGF = (gi, mp) => {
          try {
            gi = gi || {}; mp = Array.isArray(mp) ? mp : [];
            const sz = gi.Lines || gi.SZ || 19;
            const ev = gi.GName || gi.EV || 'Event';
            const dt = gi.GDate || gi.DT || new Date().toISOString().slice(0, 10);
            const pb = gi.Black || gi.PB || 'B';
            const pw = gi.White || gi.PW || 'W';
            const br = gi.BGrade || gi.BR || '';
            const wr = gi.WGrade || gi.WR || '';
            const km = gi.Dum || gi.KM || '6.5';
            const re = gi.GameR || gi.RE || '';
            const ha = gi.Handi || gi.HA || '0';
            let header = `(;GM[1]FF[4]CA[UTF-8]AP[nihonkiin-edge]SZ[${sz}]EV[${ev}]DT[${dt}]PB[${pb}]PW[${pw}]`;
            if (br) header += `BR[${br}]`;
            if (wr) header += `WR[${wr}]`;
            if (km) header += `KM[${km}]`;
            if (re) header += `RE[${re}]`;
            if (ha) header += `HA[${ha}]`;
            let body = '';
            if (mp.length > 1) {
              for (let i = 1; i < mp.length; i++) {
                const mv = mp[i];
                if (!mv || typeof mv !== 'object') continue;
                const color = (mv.S === 0) ? 'B' : 'W';
                const x = mv.X, y = mv.Y;
                if (x === 0 && y === 0) { body += `;${color}[tt]`; continue; }
                if (typeof x === 'number' && typeof y === 'number' && x >= 1 && x <= 19 && y >= 1 && y <= 19) {
                  const col = String.fromCharCode('a'.charCodeAt(0) + x - 1);
                  const row = String.fromCharCode('a'.charCodeAt(0) + y - 1);
                  body += `;${color}[${col}${row}]`;
                }
              }
            }
            return header + body + ')';
          } catch (e) {
            console.warn(TAG, 'failed to compose SGF', e);
            return null;
          }
        };

        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const clone = (obj) => {
          try { return JSON.parse(JSON.stringify(obj)); } catch (err) {
            console.warn(TAG, 'failed to clone object', err);
            return null;
          }
        };
        const goLast = async () => {
          try {
            const btn = document.getElementById('control_last');
            if (btn) {
              btn.click();
              await sleep(200);
            }
          } catch (e) {
            console.warn(TAG, 'goLast failed', e);
          }
        };
        const tryDom = () => {
          try {
            const el = document.getElementById('gibo_txt');
            const val = el && typeof el.value === 'string' ? el.value : '';
            if (val && val.startsWith('(') && val.length > 50) {
              return { sgf: val, source: 'dom' };
            }
          } catch (e) {
            console.warn(TAG, 'tryDom failed', e);
          }
          return null;
        };

        const ensureCapture = () => {
          if (window.__nihonkiinCaptureSetup) return;
          window.__nihonkiinCaptureSetup = true;
          const capture = (tag) => {
            try {
              const gi = window.GameI;
              const mp = window.MoveP;
              if (gi && Array.isArray(mp) && mp.length > 1) {
                const clonedGi = clone(gi);
                const clonedMp = clone(mp);
                if (clonedGi && clonedMp) {
                  window.__nihonkiinCaptureState = { gi: clonedGi, mp: clonedMp, ts: Date.now(), tag };
                }
              }
            } catch (err) {
              console.warn(TAG, 'captureMoveP failed', err);
            }
          };
          window.__nihonkiinCaptureState = { gi: null, mp: null, ts: 0, tag: 'init' };
          window.__nihonkiinCaptureNow = capture;
          capture('initial');

          if (typeof window.SetCastInfo === 'function') {
            if (!window._nihonkiin_origSetCastInfo) {
              window._nihonkiin_origSetCastInfo = window.SetCastInfo;
              window.SetCastInfo = function (...args) {
                try {
                  return window._nihonkiin_origSetCastInfo.apply(this, args);
                } finally {
                  capture('SetCastInfo');
                }
              };
            }
          } else {
            console.warn(TAG, 'SetCastInfo not defined during hook setup');
          }

          if (!window.__nihonkiinCaptureInterval) {
            window.__nihonkiinCaptureInterval = setInterval(() => {
              const state = window.__nihonkiinCaptureState;
              if (state && state.mp && state.mp.length > 1 && state.gi) return;
              capture('interval');
            }, 1000);
          }
        };

        const waitCaptured = async (timeoutMs = 8000) => {
          const deadline = Date.now() + timeoutMs;
          while (Date.now() < deadline) {
            const state = window.__nihonkiinCaptureState;
            if (state && state.mp && state.mp.length > 1 && state.gi) {
              return state;
            }
            if (typeof window.__nihonkiinCaptureNow === 'function') {
              window.__nihonkiinCaptureNow('wait-loop');
            }
            await sleep(250);
          }
          return null;
        };

        const viaHook = () => new Promise((resolve) => {
          try {
            let captured = null;
            const orig = (typeof window.saveToFile_Chrome === 'function') ? window.saveToFile_Chrome : null;
            if (!window._nihonkiin_origSaveToFile && orig) {
              window._nihonkiin_origSaveToFile = orig;
            }
            window.saveToFile_Chrome = function (n, c) {
              try {
                captured = typeof c === 'string' ? c : (c ? String(c) : '');
              } catch (err) {
                console.warn(TAG, 'saveToFile capture failed', err);
              }
              if (window._nihonkiin_origSaveToFile) {
                try { return window._nihonkiin_origSaveToFile.apply(this, arguments); } catch (err) {
                  console.warn(TAG, 'saveToFile original failed', err);
                }
              } else if (orig) {
                try { return orig.apply(this, arguments); } catch (err) {
                  console.warn(TAG, 'saveToFile inline failed', err);
                }
              }
              return undefined;
            };
            ensureCapture();
            try {
              window.sgfSave && window.sgfSave();
            } catch (err) {
              console.warn(TAG, 'sgfSave throw', err);
            }
            setTimeout(() => {
              if (captured && captured.startsWith('(') && captured.length > 50) {
                resolve({ sgf: captured, source: 'saveToFile' });
              } else {
                resolve(null);
              }
            }, 1000);
          } catch (e) {
            console.warn(TAG, 'viaHook failed', e);
            resolve(null);
          }
        });

        return (async () => {
          if (location.hostname.endsWith('19x19.com')) {
            try {
              const match = (location.pathname.match(/\/engine\/live\/(?:data|view)\/(\d+)/) || []);
              const id = match[1];
              if (id) {
                const res = await fetch(`/engine/live/data/${id}`, { credentials: 'include' });
                const txt = await res.text();
                if (/\(;GM\[1\]/.test(txt)) return { sgf: txt, source: '19x19:data' };
                try {
                  const json = JSON.parse(txt);
                  if (json.sgf || json.SGF) return { sgf: String(json.sgf || json.SGF), source: '19x19:json' };
                  const moves = json.moves || json.record || json.steps || [];
                  if (Array.isArray(moves) && moves.length > 0) {
                    const sz = 19;
                    let header = `(;GM[1]FF[4]CA[UTF-8]AP[19x19-ext]SZ[${sz}]`;
                    if (json.event) header += `EV[${json.event}]`;
                    if (json.date) header += `DT[${json.date}]`;
                    if (json.black) header += `PB[${json.black}]`;
                    if (json.white) header += `PW[${json.white}]`;
                    let body = '';
                    for (const mv of moves) {
                      const color = (mv.color === 'B' || mv.c === 'B' || mv.turn === 'B' || mv.s === 0) ? 'B' : 'W';
                      const x = mv.x ?? mv.X;
                      const y = mv.y ?? mv.Y;
                      if (x === 0 && y === 0) { body += `;${color}[tt]`; continue; }
                      if (typeof x === 'number' && typeof y === 'number' && x >= 1 && x <= 19 && y >= 1 && y <= 19) {
                        const col = String.fromCharCode('a'.charCodeAt(0) + x - 1);
                        const row = String.fromCharCode('a'.charCodeAt(0) + y - 1);
                        body += `;${color}[${col}${row}]`;
                      }
                    }
                    return { sgf: header + body + ')', source: '19x19:moves' };
                  }
                } catch (err) {
                  console.warn(TAG, '19x19 JSON parse failed', err);
                }
              }
              const a = document.querySelector('a[href$=".sgf"], a[href*=".sgf?"]');
              if (a && a.href) {
                const r = await fetch(a.href, { credentials: 'include' });
                const s = await r.text();
                if (/\(;GM\[1\]/.test(s)) return { sgf: s, source: '19x19:link' };
              }
            } catch (err) {
              console.warn(TAG, '19x19 fallback failed', err);
            }
          }

          await goLast();
          ensureCapture();
          const domResult = tryDom();
          if (domResult) return domResult;

          const hookResult = await viaHook();
          if (hookResult && hookResult.sgf) return hookResult;

          const captured = await waitCaptured();
          if (captured && captured.mp && captured.mp.length > 1 && captured.gi) {
            const sgfFromCaptured = toSGF(captured.gi, captured.mp);
            if (sgfFromCaptured) {
              return { sgf: sgfFromCaptured, source: `capture:${captured.tag || 'unknown'}` };
            }
          }

          const gi = (typeof window.GameI !== 'undefined') ? clone(window.GameI) : null;
          const mp = (typeof window.MoveP !== 'undefined') ? clone(window.MoveP) : null;
          if (gi && Array.isArray(mp) && mp.length > 1) {
            const fallback = toSGF(gi, mp);
            if (fallback) return { sgf: fallback, source: 'global' };
          }

          console.warn(TAG, 'SGF capture failed in main world');
          return { error: 'no_sgf' };
        })();
      }
    }, (results) => {
      const raw = results && results[0] ? results[0].result : null;
      if (!raw) {
        console.warn('[SGF-DL] compose-sgf-in-main returned empty result');
        sendResponse({ ok: false, error: 'no_result' });
        return;
      }
      const payload = typeof raw === 'string' ? { sgf: raw, source: 'legacy' } : raw;
      if (!payload || !payload.sgf) {
        const errMsg = payload && payload.error ? payload.error : 'empty_sgf';
        console.warn('[SGF-DL] compose-sgf-in-main missing SGF', payload);
        sendResponse({ ok: false, error: errMsg });
        return;
      }
      const sgf = String(payload.sgf).replace(/((?:PB|PW|EV|GN)\[)([^\]]*)\]/g,
        (m, prefix, val) => prefix + toJapanese(val) + ']');
      const head = sgf.slice(0, 1000);
      const get = (k) => { const m = head.match(new RegExp('\\b' + k + '\\[([^\\]]*)\\]')); return m ? m[1] : ''; };
      const dtRaw = get('DT');
      const m = dtRaw.match(/(\d{4})[-\/.]?(\d{2})[-\/.]?(\d{2})/);
      const dt = m ? `${m[1]}-${m[2]}-${m[3]}` : new Date().toISOString().slice(0, 10);
      const sanitize = (s) => (s || '').replace(/[\\/:*?"<>|\n\r\t]+/g, '_').trim() || 'unknown';
      const ev = sanitize(get('EV')) || 'Event';
      const pb = sanitize(get('PB')) || 'Black';
      const pw = sanitize(get('PW')) || 'White';
      const filename = `nihonkiin_sgf/${dt}_${ev}_${pb}_vs_${pw}.sgf`;
      sendResponse({ ok: true, sgf, filename, source: payload.source || 'unknown' });
    });
    return true; // async
  }

  if (msg && msg.type === 'download-sgf-ugen' && Number.isInteger(msg.sno)) {
    (async () => {
      let tabId;
      try {
        const viewerUrl = `${UGEN_VIEWER_URL}?sno=${msg.sno}`;
        const tab = await createInactiveTab(viewerUrl);
        tabId = tab.id;
        await waitForTabComplete(tabId);
        const resp = await sendMessageToTab(tabId, { type: 'fetch-sgf-now' });
        if (!resp || !resp.ok || !resp.sgf) {
          const errorMsg = resp && resp.error ? resp.error : 'no_sgf';
          throw new Error(errorMsg);
        }
        const downloadResult = await triggerDownload(resp.sgf, resp.filename, false);
        sendResponse({ ok: true, filename: downloadResult.filename, downloadId: downloadResult.downloadId });
      } catch (e) {
        console.warn('[SGF-DL] list download failed', e);
        sendResponse({ ok: false, error: e && e.message ? e.message : String(e) });
      } finally {
        if (tabId !== undefined) {
          try { chrome.tabs.remove(tabId); } catch (err) {}
        }
      }
    })();
    return true;
  }

  if (msg && msg.type === 'fetch-19x19-live-games') {
    (async () => {
      try {
        const [liveRes, histRes] = await Promise.all([
          fetch('https://api.19x19.com/api/engine/golives/all'),
          fetch('https://api.19x19.com/api/engine/golives/history?page=0&size=20&live_type=TOP_LIVE')
        ]);
        const liveData = await liveRes.json();
        const histData = await histRes.json();
        const fmt = (st) => st ? `${st.date.year}-${String(st.date.month).padStart(2,'0')}-${String(st.date.day).padStart(2,'0')}` : '';
        const liveGames = (liveData.data || []).map(g => {
          const m = g.liveMatch;
          return { liveId: m.liveId, name: toJapanese(m.name), pb: toJapanese(m.pb), pw: toJapanese(m.pw), moveNum: m.moveNum, gameResult: m.gameResult, status: 'live', date: fmt(m.startTime) };
        });
        const histGames = (histData.data && histData.data.matches || []).map(g => ({
          liveId: g.liveId, name: toJapanese(g.name), pb: toJapanese(g.pb), pw: toJapanese(g.pw), moveNum: g.moveNum, gameResult: g.gameResult, status: 'finished', date: fmt(g.startTime)
        }));
        sendResponse({ ok: true, live: liveGames, history: histGames });
      } catch (e) {
        console.warn('[SGF-DL] fetch-19x19-live-games error', e);
        sendResponse({ ok: false, error: e.message || String(e) });
      }
    })();
    return true;
  }

  if (msg && msg.type === 'fetch-foxwq-games') {
    (async () => {
      try {
        const res = await fetch('https://foxwq.com/qipu/');
        const html = await res.text();
        const games = [];
        const linkRegex = /<a\s[^>]*href="\/qipu\/newlist\/id\/(\d+)\.html"[^>]*>([^<]+)<\/a>/gi;
        let m;
        while ((m = linkRegex.exec(html)) !== null) {
          const id = m[1];
          const rawTitle = m[2].trim();
          const afterLink = html.slice(m.index + m[0].length, m.index + m[0].length + 300);
          const dateMatch = afterLink.match(/(\d{4}-\d{2}-\d{2})\s+\d{2}:\d{2}/);
          const date = dateMatch ? dateMatch[1] : '';
          games.push({
            source: 'foxwq',
            id,
            title: toJapanese(rawTitle),
            date,
            url: `https://foxwq.com/qipu/newlist/id/${id}.html`
          });
        }
        sendResponse({ ok: true, games });
      } catch (e) {
        console.warn('[SGF-DL] fetch-foxwq-games error', e);
        sendResponse({ ok: false, error: e.message || String(e) });
      }
    })();
    return true;
  }

  if (msg && msg.type === 'download-sgf-foxwq' && msg.url) {
    (async () => {
      try {
        const res = await fetch(msg.url);
        const html = await res.text();
        const containerIdx = html.indexOf('id="player-container"');
        if (containerIdx === -1) {
          sendResponse({ ok: false, error: 'no_player_container' });
          return;
        }
        const tagEnd = html.indexOf('>', containerIdx);
        const content = html.slice(tagEnd + 1);
        const sgfIdx = content.indexOf('(;');
        if (sgfIdx === -1) {
          sendResponse({ ok: false, error: 'sgf_not_found_in_container' });
          return;
        }
        const divEnd = content.indexOf('</div>');
        let sgf = content.slice(sgfIdx, divEnd > -1 ? divEnd : undefined).trim()
          .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ')
          .replace(/\r\n/g, '\n');
        // Fix unbalanced parentheses (SGF bracket-aware)
        let openCount = 0, closeCount = 0, inBracket = false;
        for (let i = 0; i < sgf.length; i++) {
          const ch = sgf[i];
          if (inBracket) {
            if (ch === '\\' && i + 1 < sgf.length) { i++; continue; }
            if (ch === ']') inBracket = false;
            continue;
          }
          if (ch === '[') { inBracket = true; continue; }
          if (ch === '(') openCount++;
          else if (ch === ')') closeCount++;
        }
        if (openCount > closeCount) sgf += ')'.repeat(openCount - closeCount);
        const filename = filenameFromSgfFoxwq(sgf);
        const result = await triggerDownload(sgf, filename, !!msg.saveAs);
        sendResponse({ ok: true, filename: result.filename, downloadId: result.downloadId });
      } catch (e) {
        console.warn('[SGF-DL] download-sgf-foxwq error', e);
        sendResponse({ ok: false, error: e.message || String(e) });
      }
    })();
    return true;
  }

  if (msg && msg.type === 'download-sgf-19x19-live' && msg.liveId) {
    (async () => {
      try {
        const res = await fetch(`https://api.19x19.com/api/engine/golives/situation/${msg.liveId}?no_cache=1`);
        const data = await res.json();
        if (data.code !== '0' || !data.data) {
          sendResponse({ ok: false, error: 'api_error: ' + (data.msg || 'unknown') });
          return;
        }
        const match = data.data.liveMatch;
        const sgf = convert19x19ToSgf(match, data.data.moves);
        const dt = match.startTime
          ? `${match.startTime.date.year}-${String(match.startTime.date.month).padStart(2,'0')}-${String(match.startTime.date.day).padStart(2,'0')}`
          : new Date().toISOString().slice(0, 10);
        const san = (s) => (s || '').replace(/[\/:*?"<>|\n\r\t]+/g, '_').trim() || 'unknown';
        const filename = `nihonkiin_sgf/${dt}_${san(toJapanese(match.name))}_${san(toJapanese(match.pb))}_vs_${san(toJapanese(match.pw))}.sgf`;
        const result = await triggerDownload(sgf, filename, !!msg.saveAs);
        sendResponse({ ok: true, sgf, filename: result.filename, downloadId: result.downloadId });
      } catch (e) {
        console.warn('[SGF-DL] download-sgf-19x19-live error', e);
        sendResponse({ ok: false, error: e.message || String(e) });
      }
    })();
    return true;
  }
});

// Alt+S hotkey from the viewer tab
chrome.commands && chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'save-sgf') return;
  try {
    const { enableHotkey = true } = await chrome.storage.sync.get({ enableHotkey: true });
    if (!enableHotkey) return;
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs || !tabs.length) return;
    const tab = tabs[0];
    const tabUrl = tab.url || '';
    const isSupported = /^https:\/\/u-gen\.nihonkiin\.or\.jp\/kifu_new\/live\/viewer\.asp/.test(tabUrl)
      || /19x19\.com\/engine\/live/.test(tabUrl)
      || /foxwq\.com\/qipu\/newlist\/id\//.test(tabUrl);
    if (!isSupported) return;
    chrome.tabs.sendMessage(tab.id, { type: 'fetch-sgf-now' }, (resp) => {
      const err = chrome.runtime.lastError;
      if (err) {
        console.warn('[SGF-DL] hotkey fetch failed', err);
        return;
      }
      if (!resp || !resp.ok) {
        console.warn('[SGF-DL] hotkey fetch returned error', resp && resp.error);
        return;
      }
      const { sgf, filename } = resp;
      const dataUrl = 'data:application/x-go-sgf;charset=utf-8,' + encodeURIComponent(sgf);
      chrome.downloads.download({ url: dataUrl, filename, saveAs: false, conflictAction: 'uniquify' }, () => {
        const dwErr = chrome.runtime.lastError;
        if (dwErr) {
          console.warn('[SGF-DL] hotkey download failed', dwErr);
        }
        
      });
    });
  } catch (e) {
    console.warn('[SGF-DL] hotkey handler error', e);
  }
});












