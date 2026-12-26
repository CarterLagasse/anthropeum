// Runs on the completed scoreboard after a score save or a manual toolbar click.
async function collectLinks(expected) {
  if (location.origin !== 'https://anthropeum.com') return null;
  const rows = [...document.querySelectorAll('button.end-round')];
  if (rows.length !== 10) return null;
  if (expected) {
    const number = el => Number(el?.textContent.replace(/\D/g, '') || NaN);
    const total = number(document.querySelector('.end-total'));
    const scores = rows.map(row => number(row.querySelector('.end-round-score')));
    const tiles = scores.map(n => n >= 9000 ? 'B' : n >= 6000 ? 'G' : n >= 3000 ? 'Y' : 'R').join('');
    if (total !== expected.score || tiles !== expected.tiles ||
        scores.reduce((a,b) => a+b,0) !== total) return null;
  }
  const expanded = row => row.getAttribute('aria-expanded') === 'true';
  const previous = rows.find(expanded);
  const links = [];
  try {
    for (const row of rows) {
      if (!row.isConnected) return null;
      if (!expanded(row)) row.click();
      let href;
      for (let attempt = 0; attempt < 25; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 40));
        const panel = row.nextElementSibling;
        if (!expanded(row) || !panel?.matches('.end-round-details')) continue;
        href = [...panel.querySelectorAll('a[href]')].map(a => a.href)
          .find(url => /^https:\/\/(?:www\.)?(?:metmuseum\.org\/art\/collection\/search\/\d+|clevelandart\.org\/art\/[\w.-]+)\/?(?:[?#].*)?$/.test(url));
        if (href) break;
      }
      if (!href) return null;
      links.push(href.split(/[?#]/)[0]);
    }
    return new Set(links).size === 10 ? links : null;
  } finally {
    const current = rows.find(expanded);
    if (current !== previous) (previous || current)?.click();
  }
}

chrome.action.onClicked.addListener(async tab => {
  let status = 'open';
  if (tab.url?.startsWith('https://anthropeum.com/')) {
    status = 'incomplete';
    try {
      const [{result}] = await chrome.scripting.executeScript({
        target: {tabId: tab.id}, func: collectLinks
      });
      if (result) {
        const key = crypto.randomUUID();
        await chrome.storage.session.set({[key]:result});
        status = key;
      }
    } catch { /* Do not log the page or links. */ }
  }
  await chrome.tabs.create({url:chrome.runtime.getURL('collection.html#'+status)});
});

async function archiveScore({date, score, tiles}) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isInteger(score) ||
      score < 0 || score > 100000 || !/^[BGYR]{10}$/.test(tiles)) return 'invalid';
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  if (date !== today) return 'not-today';
  const key = 'day:' + date;
  const existing = (await chrome.storage.local.get(key))[key];
  if (existing) return 'existing';
  const tabs = await chrome.tabs.query({url:'https://anthropeum.com/*'});
  let links;
  for (const tab of tabs) {
    try {
      const [{result}] = await chrome.scripting.executeScript({
        target:{tabId:tab.id}, func:collectLinks, args:[{score, tiles}]
      });
      if (result) { links=result; break; }
    } catch { /* Tab was closed or inaccessible. */ }
  }
  if (!links) return 'missing';
  await chrome.storage.local.set({[key]:links});
  // The archive page fetches museum details directly. No links go to the dashboard.
  await chrome.tabs.create({url:chrome.runtime.getURL('collection.html#'+date)});
  return 'saved';
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.type !== 'archive-score' || sender.id !== chrome.runtime.id ||
      !sender.tab || sender.frameId !== 0) return;
  archiveScore(message).then(respond, () => respond('failed'));
  return true;
});
