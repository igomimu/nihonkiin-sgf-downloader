document.addEventListener('DOMContentLoaded', async () => {
  const { enableHotkey = true } = await chrome.storage.sync.get({ enableHotkey: true });
  const cb = document.getElementById('enableHotkey');
  cb.checked = !!enableHotkey;
  cb.addEventListener('change', async () => {
    await chrome.storage.sync.set({ enableHotkey: cb.checked });
    const s = document.getElementById('status');
    s.textContent = '保存しました';
    setTimeout(()=> s.textContent = '', 1200);
  });
});

