// Only the score dashboard requests capture. The GitHub token stays there.
{
const statusLine = document.getElementById('museum-status');
if (statusLine && statusLine.dataset.capture === '2' && !globalThis.anthropeumCaptureInstalled) {
  globalThis.anthropeumCaptureInstalled = true;
  statusLine.dataset.history = 'archive';
  statusLine.dataset.connected = 'true';
  const stats = statusLine.dataset.stats === '3';
  if (stats) statusLine.dataset.auto = 'true';
  statusLine.textContent = stats
    ? "Paste your scorecard or leave the box empty and click Submit with today's scoreboard open."
    : "Today's links upload directly to GitHub. Leave your completed scoreboard open.";
  if (stats) document.getElementById('score-input').dispatchEvent(new Event('input'));
  else document.getElementById('score-save').textContent = 'Add score + archive';
  window.addEventListener('message', async event => {
    if (event.source !== window || event.data?.type !== 'anthropeum-capture') return;
    const port = event.ports[0];
    if (!port) return;
    document.getElementById('capture-detail')?.remove();
    try {
      const {date, score, tiles} = event.data;
      if(event.data.history){
        port.postMessage(await chrome.runtime.sendMessage({type:'past-rounds',date}));
        return;
      }
      const result = await chrome.runtime.sendMessage({type:'archive-score', date, score, tiles, ...(stats ? {stats:true} : {})});
      // Older dashboard releases accept only string error codes.
      if (result?.code === 'links' && !statusLine.dataset.roundErrors) {
        const detail = document.createElement('p');
        detail.id = 'capture-detail';
        detail.className = 'add-status bad';
        detail.textContent = 'Round ' + result.round + (result.reason === 'no-anchor'
          ? ' opened, but no links appeared in the panel.'
          : ' opened, but none of its links matched a supported museum URL.');
        statusLine.after(detail);
        port.postMessage('links');
      } else {
        port.postMessage(result ?? 'extension');
      }
    } catch {
      port.postMessage('extension');
    } finally {
      port.close();
    }
  });
}
}
