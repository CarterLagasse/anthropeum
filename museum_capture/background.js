// Runs on the completed scoreboard when the dashboard requests links.
async function collectLinks(expected) {
  if (location.origin !== 'https://anthropeum.com') return 'access';
  const rows = [...document.querySelectorAll('button.end-round')];
  if (rows.length !== 10) return 'rounds';
  if (expected) {
    const number = el => Number(el?.textContent.replace(/\D/g, '') || NaN);
    const total = number(document.querySelector('.end-total'));
    const scores = rows.map(row => number(row.querySelector('.end-round-score')));
    if (!Number.isInteger(total) || scores.some(n => !Number.isInteger(n) || n > 10000) ||
        scores.reduce((a,b) => a+b,0) !== total) return 'scores';
    const tiles = scores.map(n => n >= 9000 ? 'B' : n >= 6000 ? 'G' : n >= 3000 ? 'Y' : 'R').join('');
    if (total !== expected.score || tiles !== expected.tiles) return 'mismatch';
  }
  const expanded = row => row.getAttribute('aria-expanded') === 'true';
  const previous = rows.find(expanded);
  const links = [];
  try {
    for (const row of rows) {
      if (!row.isConnected) return 'panels';
      if (!expanded(row)) row.click();
      let href, panelFound=false;
      for (let attempt = 0; attempt < 25; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 40));
        const panel = row.nextElementSibling;
        if (!expanded(row) || !panel?.matches('.end-round-details')) continue;
        panelFound=true;
        href = [...panel.querySelectorAll('a[href]')].map(a => a.href)
          .find(url => /^https:\/\/(?:www\.)?(?:metmuseum\.org\/art\/collection\/search\/\d+|clevelandart\.org\/art\/[\w.-]+)\/?(?:[?#].*)?$/.test(url));
        if (href) break;
      }
      if (!href) return panelFound ? 'links' : 'panels';
      links.push(href.split(/[?#]/)[0]);
    }
    return new Set(links).size === 10 ? links : 'duplicates';
  } finally {
    const current = rows.find(expanded);
    if (current !== previous) (previous || current)?.click();
  }
}

async function archiveScore({date, score, tiles}) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isInteger(score) ||
      score < 0 || score > 100000 || !/^[BGYR]{10}$/.test(tiles)) return 'invalid';
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  if (date !== today) return 'not-today';
  const tabs = await chrome.tabs.query({url:'https://anthropeum.com/*'});
  if (!tabs.length) return 'no-tab';
  // Prefer diagnostics from a matching scoreboard over unrelated open tabs.
  const priority = ['access','rounds','scores','mismatch','panels','links','duplicates'];
  let failure = 'access';
  for (const tab of tabs) {
    try {
      const [{result}] = await chrome.scripting.executeScript({
        target:{tabId:tab.id}, func:collectLinks, args:[{score, tiles}]
      });
      if (Array.isArray(result)) return result;
      if (priority.indexOf(result) > priority.indexOf(failure)) failure = result;
    } catch { /* Tab was closed or inaccessible. */ }
  }
  return failure;
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.type !== 'archive-score' || sender.id !== chrome.runtime.id ||
      !sender.tab || sender.frameId !== 0) return;
  archiveScore(message).then(respond, () => respond('failed'));
  return true;
});
