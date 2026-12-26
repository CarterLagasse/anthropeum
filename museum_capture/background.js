// Runs on the completed scoreboard when the dashboard requests links.
async function collectLinks(expected) {
  if (location.origin !== 'https://anthropeum.com') return 'access';
  // The classic scoreboard has an accordion per round. Results Atlas
  // (both rail and filmstrip) reuses a single panel for numbered tabs.
  const classic = [...document.querySelectorAll('button.end-round')];
  const atlas = classic.length !== 10;
  const tab = i => document.getElementById('ra-tab-' + i);
  const rows = atlas ? Array.from({length:10}, (_, i) => tab(i+1)) : classic;
  if (atlas && (!tab(0) || rows.some(row => !row) || tab(11))) return 'rounds';
  if (expected) {
    const number = text => Number(text?.replace(/\D/g, '') || NaN);
    const scores = rows.map(row => {
      if (!atlas) return number(row.querySelector('.end-round-score')?.textContent);
      // Only the final points field is relevant. Titles may contain dates and commas.
      const points = row.getAttribute('aria-label')?.split(', ').pop().match(/^(\d[\d,.\s']*)\s+points$/i);
      return number(points?.[1]);
    });
    const sum = scores.reduce((a,b) => a+b,0);
    if (scores.some(n => !Number.isInteger(n) || n > 10000)) return 'scores';
    if (!atlas && number(document.querySelector('.end-total')?.textContent) !== sum) return 'scores';
    const tiles = scores.map(n => n >= 9000 ? 'B' : n >= 6000 ? 'G' : n >= 3000 ? 'Y' : 'R').join('');
    if (sum !== expected.score || tiles !== expected.tiles) return 'mismatch';
  }
  const expanded = row => row.getAttribute('aria-expanded') === 'true';
  const selected = row => row.getAttribute('aria-selected') === 'true';
  const previous = atlas ? [tab(0), ...rows].find(selected) : rows.find(expanded);
  if (atlas && !previous) return 'panels';
  function museumLink(href) {
    let url;
    try { url = new URL(href); } catch { return null; }
    if (!['https:','http:'].includes(url.protocol) || url.username || url.password || url.port) return null;
    const host = url.hostname.replace(/^www\./,'');
    const path = url.pathname.replace(/\/$/,'');
    if (host === 'metmuseum.org' && /^\/art\/collection\/search\/[1-9]\d{0,9}$/.test(path))
      return 'https://www.metmuseum.org' + path;
    if (host === 'clevelandart.org' && /^\/art\/[a-zA-Z0-9][\w.-]*$/.test(path))
      return 'https://www.clevelandart.org' + path;
    return null;
  }
  const links = [];
  try {
    for (let i = 0; i < rows.length; i++) {
      const row = atlas ? tab(i+1) : rows[i];
      if (!row?.isConnected) return 'panels';
      if (!(atlas ? selected(row) : expanded(row))) row.click();
      let href, more, panelFound=false, reason='no-anchor';
      const deadline = Date.now()+2500;
      // React often commits during the next microtask. Background timers may be throttled.
      await Promise.resolve();
      for (let attempt=0; attempt<60 && Date.now()<deadline; attempt++) {
        if (attempt) await new Promise(resolve => setTimeout(resolve, 40));
        const panel = atlas ? document.getElementById('ra-panel') : row.nextElementSibling;
        if (atlas) {
          if (!selected(row) || panel?.getAttribute('aria-labelledby') !== row.id) continue;
        } else if (!expanded(row) || !panel?.matches('.end-round-details')) continue;
        panelFound=true;
        const anchors = [...panel.querySelectorAll('a[href]')];
        if (anchors.length) reason = 'unrecognized';
        href = anchors.map(a => museumLink(a.href)).find(Boolean);
        if (href) break;
        // Only the reveal control for this round, never the external museum link.
        if (!more) {
          const toggle = panel.querySelector('button.reveal-more-link[aria-controls="reveal-more"][aria-expanded="false"]');
          if (toggle) {
            more = toggle;
            toggle.click();
          }
        }
      }
      if (more?.isConnected && more.getAttribute('aria-expanded') === 'true') more.click();
      if (!href) return panelFound ? {code:'links',round:i+1,reason} : 'panels';
      links.push(href);
    }
    return new Set(links).size === 10 ? links : 'duplicates';
  } finally {
    if (atlas) {
      const original = document.getElementById(previous.id);
      if (original && !selected(original)) original.click();
    } else {
      const current = rows.find(expanded);
      if (current !== previous) (previous || current)?.click();
    }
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
      if (priority.indexOf(result?.code || result) > priority.indexOf(failure?.code || failure)) failure = result;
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
