const statusLine = document.getElementById('museum-status');
if (statusLine) {
  statusLine.dataset.connected = 'true';
  statusLine.textContent = 'Automatic archiving is for today only. Leave your completed scoreboard open.';
  document.getElementById('score-save').textContent = 'Add score + archive';
  window.addEventListener('message', async event => {
    if (event.source !== window || event.data?.type !== 'anthropeum-score-saved') return;
    const {date, score, tiles} = event.data;
    statusLine.textContent = 'Score saved. Checking your completed scoreboard…';
    try {
      const result = await chrome.runtime.sendMessage({type:'archive-score', date, score, tiles});
      if (result === 'existing') {
        statusLine.textContent = 'Already archived on this device. Nothing changed.';
        return;
      }
      if (result === 'saved') {
        statusLine.textContent = 'Ten museum links saved on this device for ' + date + '.';
        return;
      }
    } catch { /* The score was already saved. */ }
    statusLine.textContent = 'Score saved. No matching archive saved. Open the completed scoreboard for today and paste the score again to retry.';
  });
}
