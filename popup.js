document.addEventListener('DOMContentLoaded', async () => {
  const btn = document.getElementById('saveCurrent');
  const st = document.getElementById('status');
  document.getElementById('openDashboard').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
    window.close();
  });
  btn.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) { st.textContent = 'タブが見つかりません'; return; }
    const url = tab.url || '';
    const isNihonkiin = /^https:\/\/u-gen\.nihonkiin\.or\.jp\/kifu_new\/live\/viewer\.asp/.test(url);
    const is19x19 = /19x19\.com\/engine\/live/.test(url);
    const isFoxwq = /foxwq\.com\/qipu\/newlist\/id\//.test(url);
    if (!isNihonkiin && !is19x19 && !isFoxwq) {
      st.textContent = 'viewer / 19x19.com / foxwq.com 棋譜ページで実行してください';
      return;
    }
    chrome.tabs.sendMessage(tab.id, { type: 'fetch-sgf-now' }, (resp) => {
      const err = chrome.runtime.lastError;
      if (err) {
        st.textContent = `取得エラー: ${err.message}`;
        return;
      }
      if (!resp || !resp.ok) {
        st.textContent = `SGF取得失敗: ${(resp && resp.error) || 'unknown'}`;
        return;
      }
      const { sgf, filename } = resp;
      chrome.runtime.sendMessage({ type: 'download-sgf', sgf, filename, saveAs: true }, (downloadResp) => {
        const dlErr = chrome.runtime.lastError;
        if (dlErr || !downloadResp || !downloadResp.ok) {
          const msg = dlErr ? dlErr.message : (downloadResp && downloadResp.error ? downloadResp.error : 'unknown');
          st.textContent = `保存失敗: ${msg}`;
          return;
        }
        st.textContent = '保存ダイアログを開きました。';
        setTimeout(() => st.textContent = '', 2000);
      });
    });
  });
});

