'use strict';
let GAMES, longestStreak, fit, monthKeys, RANGES, range, view, logSort, multipleYears;
function streakForDates(dates){
  let run=0,best=0,previous;
  for(const date of [...new Set(dates)].sort()){
    const time=toTime(date);
    run=time-previous===DAY?run+1:1;
    previous=time;
    best=Math.max(best,run);
  }
  return best;
}
function prepareScores(games){
  GAMES=games;
  multipleYears=GAMES[0].date.slice(0,4)!==GAMES.at(-1).date.slice(0,4);

  // ---- derived data, always from every game so filters never change a game's history
  GAMES.forEach((g, i) => {
    g.index = i;
    g.time = toTime(g.date);
    g.count = c => [...g.tiles].filter(x => x === c).length;
    const win = GAMES.slice(Math.max(0, i - 6), i + 1);
    g.avgScore = win.length === 7 ? mean(win.map(x => x.score)) : null;
    const known = win.map(x => x.pct).filter(Number.isFinite);
    g.avgPct = win.length === 7 && known.length ? mean(known) : null;
  });
  longestStreak=streakForDates(GAMES.map(g=>g.date));

  fit = (() => {
    const ranked=GAMES.filter(g=>Number.isFinite(g.pct));
    if(ranked.length<2)return null;
    const xs = ranked.map(g => g.score), ys = ranked.map(g => g.pct), mx = mean(xs), my = mean(ys);
    let num = 0, den = 0;
    xs.forEach((x, i) => { num += (x - mx) * (ys[i] - my); den += (x - mx) ** 2; });
    if(!den)return null;
    const m = num / den, b = my - m * mx;
    return { at: x => m * x + b };
  })();
  GAMES.forEach(g => { g.vsTypical = fit && Number.isFinite(g.pct) ? fit.at(g.score) - g.pct : null; });

  // ---- filter state
  monthKeys = [...new Set(GAMES.map(g => g.date.slice(0, 7)))];
  RANGES = [
    { id: 'all', text: 'All games', pick: () => GAMES },
    { id: 'last30', text: 'Last 30', pick: () => GAMES.slice(-30) },
    { id: 'last14', text: 'Last 14', pick: () => GAMES.slice(-14) },
    ...monthKeys.map(k => ({ id: k, text: MONTHS[+k.slice(5) - 1] + ' ' + k.slice(0, 4), pick: () => GAMES.filter(g => g.date.startsWith(k)) }))
  ];
  range = RANGES[0];
  view = GAMES;
  logSort = { key: 'date', dir: -1 };
}
