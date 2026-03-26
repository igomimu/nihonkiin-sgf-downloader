/* dashboard.js — SGF一覧ダッシュボード */
(function () {
  'use strict';

  const liveSection = document.getElementById('liveSection');
  const liveList = document.getElementById('liveList');
  const recentList = document.getElementById('recentList');
  const btnRefresh = document.getElementById('btnRefresh');
  const btnDownloadAll = document.getElementById('btnDownloadAll');
  const dlStatus = document.getElementById('dlStatus');

  let allGames = []; // unified list

  /* ── helpers ── */
  function esc(s) {
    const d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  }

  function shortDate(d) {
    if (!d) return '';
    // "2026-03-02" → "03-02"
    const parts = d.split('-');
    return parts.length >= 3 ? `${parts[1]}-${parts[2]}` : d;
  }

  function badgeClass(source) {
    return source === 'foxwq' ? 'badge-foxwq' : 'badge-19x19';
  }

  function badgeLabel(source) {
    return source === 'foxwq' ? '野狐' : '奕客';
  }

  /* ── Parse foxwq title into structured data ── */
  function parseFoxwqTitle(title) {
    // Title format: "第51期名人戦リーグ<絶芸解説> 桑原樹執黒中盤勝伊田篤史"
    // Remove commentary tag
    let clean = title.replace(/<[^>]+>/g, '').trim();
    // Try to split event from player info
    // Pattern: event + space + playerInfo
    const execMatch = clean.match(/^(.+?)\s+([\S]+執[黒白].+)$/);
    if (execMatch) {
      const event = execMatch[1];
      const playerPart = execMatch[2];
      // Parse: "桑原樹執黒中盤勝伊田篤史"
      const pMatch = playerPart.match(/^(.+?)執([黒白])(.+?勝|.+?負|.+?持碁)(.+)$/);
      if (pMatch) {
        const p1 = pMatch[1];
        const color = pMatch[2]; // 黒 or 白
        const result = pMatch[3];
        const p2 = pMatch[4];
        const black = color === '黒' ? p1 : p2;
        const white = color === '白' ? p1 : p2;
        const isWin = result.includes('勝');
        const opponentColor = color === '黒' ? '白' : '黒';
        let resultStr = '';
        if (result.includes('中盤')) {
          const winner = isWin ? color : opponentColor;
          resultStr = (winner === '黒' ? 'B' : 'W') + '+R';
        } else if (result.includes('持碁')) {
          resultStr = '0';
        } else {
          const pointMatch = result.match(/([\d.]+)目/);
          if (pointMatch) {
            const winner = isWin ? color : opponentColor;
            resultStr = (winner === '黒' ? 'B+' : 'W+') + pointMatch[1];
          } else {
            resultStr = result;
          }
        }
        return { event, black, white, result: resultStr };
      }
      // Fallback: try simpler parse without result
      const simpleMatch = playerPart.match(/^(.+?)執([黒白])(.+)$/);
      if (simpleMatch) {
        const p1 = simpleMatch[1];
        const color = simpleMatch[2];
        const rest = simpleMatch[3];
        return { event, black: color === '黒' ? p1 : rest, white: color === '白' ? p1 : rest, result: '' };
      }
      return { event, black: '', white: '', result: '' };
    }
    return { event: clean, black: '', white: '', result: '' };
  }

  /* ── Render ── */
  function renderGameRow(game) {
    const row = document.createElement('div');
    row.className = 'game-row';

    const dateEl = `<span class="game-date">${esc(shortDate(game.date))}</span>`;
    const badge = `<span class="game-badge ${badgeClass(game.source)}">${badgeLabel(game.source)}</span>`;

    let infoHtml = '';
    if (game.event) {
      infoHtml += `<div class="game-event">${esc(game.event)}</div>`;
    }
    if (game.black || game.white) {
      let players = `${esc(game.black || '?')} vs ${esc(game.white || '?')}`;
      if (game.moveNum && game.status === 'live') {
        players += ` <span class="game-result">${game.moveNum}手</span>`;
      }
      if (game.result) {
        players += ` <span class="game-result">${esc(game.result)}</span>`;
      }
      infoHtml += `<div class="game-players">${players}</div>`;
    }

    row.innerHTML = `
      ${dateEl}
      ${badge}
      <div class="game-info">${infoHtml}</div>
      <button class="btn btn-primary btn-sm game-dl" data-id="${esc(game.id)}" data-source="${esc(game.source)}">DL</button>
    `;

    row.querySelector('.game-dl').addEventListener('click', () => downloadGame(game));
    return row;
  }

  function renderAll() {
    const live = allGames.filter(g => g.status === 'live');
    const rest = allGames.filter(g => g.status !== 'live');

    // Sort rest by date descending
    rest.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    // Live section
    if (live.length > 0) {
      liveSection.style.display = '';
      liveList.innerHTML = '';
      live.forEach(g => liveList.appendChild(renderGameRow(g)));
    } else {
      liveSection.style.display = 'none';
    }

    // Recent section
    recentList.innerHTML = '';
    if (rest.length === 0 && allGames.length === 0) {
      recentList.innerHTML = '<div class="empty-msg">対局が見つかりません</div>';
    } else if (rest.length === 0) {
      // Only live games, no recent
    } else {
      rest.forEach(g => recentList.appendChild(renderGameRow(g)));
    }
  }

  /* ── Fetch data ── */
  function fetch19x19() {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'fetch-19x19-live-games' }, (resp) => {
        if (chrome.runtime.lastError) {
          resolve({ error: chrome.runtime.lastError.message });
          return;
        }
        resolve(resp);
      });
    });
  }

  function fetchFoxwq() {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'fetch-foxwq-games' }, (resp) => {
        if (chrome.runtime.lastError) {
          resolve({ error: chrome.runtime.lastError.message });
          return;
        }
        resolve(resp);
      });
    });
  }

  async function loadAll() {
    allGames = [];
    liveSection.style.display = 'none';
    liveList.innerHTML = '';
    recentList.innerHTML = '<div class="loading-row"><span class="spinner"></span> 読み込み中...</div>';
    btnRefresh.disabled = true;
    btnDownloadAll.disabled = true;
    dlStatus.textContent = '';

    let hasAnyResult = false;

    // Fetch in parallel, render progressively
    const p19x19 = fetch19x19().then(resp => {
      if (resp && resp.ok) {
        const liveGames = (resp.live || []).map(g => ({
          source: '19x19',
          id: String(g.liveId),
          event: g.name || '',
          black: g.pb || '',
          white: g.pw || '',
          date: g.date || '',
          status: g.status || 'live',
          result: g.gameResult || '',
          moveNum: g.moveNum || 0,
        }));
        const histGames = (resp.history || []).map(g => ({
          source: '19x19',
          id: String(g.liveId),
          event: g.name || '',
          black: g.pb || '',
          white: g.pw || '',
          date: g.date || '',
          status: 'finished',
          result: g.gameResult || '',
          moveNum: g.moveNum || 0,
        }));
        allGames.push(...liveGames, ...histGames);
        hasAnyResult = true;
        renderAll();
      } else if (resp && resp.error) {
        console.warn('19x19 error:', resp.error);
      }
    });

    const pFoxwq = fetchFoxwq().then(resp => {
      if (resp && resp.ok) {
        const games = (resp.games || []).map(g => {
          const parsed = parseFoxwqTitle(g.title || '');
          return {
            source: 'foxwq',
            id: g.id || '',
            event: parsed.event || g.title || '',
            black: parsed.black || '',
            white: parsed.white || '',
            date: g.date || '',
            status: 'finished',
            result: parsed.result || '',
            moveNum: 0,
            url: g.url || '',
          };
        });
        allGames.push(...games);
        hasAnyResult = true;
        renderAll();
      } else if (resp && resp.error) {
        console.warn('foxwq error:', resp.error);
      }
    });

    await Promise.all([p19x19, pFoxwq]);

    if (!hasAnyResult) {
      recentList.innerHTML = '<div class="error-msg">データの取得に失敗しました。</div>';
    } else {
      renderAll();
    }

    btnRefresh.disabled = false;
    btnDownloadAll.disabled = false;
  }

  /* ── Download ── */
  function downloadGame(game) {
    return new Promise((resolve) => {
      let msg;
      if (game.source === '19x19') {
        msg = { type: 'download-sgf-19x19-live', liveId: parseInt(game.id, 10) };
      } else {
        msg = { type: 'download-sgf-foxwq', url: game.url || `https://foxwq.com/qipu/newlist/id/${game.id}.html` };
      }
      chrome.runtime.sendMessage(msg, (resp) => {
        if (chrome.runtime.lastError) {
          console.warn('DL error:', chrome.runtime.lastError.message);
        }
        resolve(resp);
      });
    });
  }

  async function downloadAll() {
    const games = allGames.filter(g => g.status !== 'live' || g.result);
    if (games.length === 0) {
      dlStatus.textContent = 'ダウンロード対象がありません';
      return;
    }
    btnDownloadAll.disabled = true;
    let successCount = 0, failCount = 0;
    for (let i = 0; i < games.length; i++) {
      dlStatus.textContent = `ダウンロード中... ${i + 1}/${games.length}`;
      const resp = await downloadGame(games[i]);
      if (resp && resp.ok) successCount++; else failCount++;
      if (i < games.length - 1) {
        await new Promise(r => setTimeout(r, 500));
      }
    }
    dlStatus.textContent = failCount > 0
      ? `${successCount}件成功、${failCount}件失敗`
      : `${games.length}件のダウンロード完了`;
    btnDownloadAll.disabled = false;
  }

  /* ── Events ── */
  btnRefresh.addEventListener('click', loadAll);
  btnDownloadAll.addEventListener('click', downloadAll);

  // Initial load
  loadAll();
})();
