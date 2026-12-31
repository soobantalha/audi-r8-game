/**
 * AURÉVOLT DRIVE — SOOBAN TALHA TECHNOLOGIES
 * Advanced VFX Telemetry Command Center (Google Apps Script)
 *
 * ONE-TIME SETUP:
 * 1. Open Google Sheets -> Extensions -> Apps Script (or script.google.com).
 * 2. Paste this entire file into Code.gs and Save.
 * 3. With `setupAnalytics` selected in the top dropdown, click ▶ Run once
 *    to create/validate the Events & Errors tabs and save SHEET_ID.
 *    (Optional: set Script Property `ADMIN_KEY` to restrict dashboard access
 *     via `?key=YOUR_SECRET`.)
 * 4. Click Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone (required so the game can POST events)
 * 5. Copy the `/exec` URL into your game project's `.env`:
 *      VITE_ANALYTICS_URL="https://script.google.com/macros/s/.../exec"
 * 6. Rebuild & redeploy the game (`npm run build`).
 *
 * Privacy: Records only player display nickname, mode, vehicle, device class,
 * screen resolution, playtime seconds, average FPS sample, and JS error summaries.
 * No emails, passwords, IPs, or personal identifiers are collected.
 */

var SHEET_EVENTS = 'Events';
var SHEET_ERRORS = 'Errors';
var EVENT_HEADERS = ['Timestamp', 'Player', 'Event', 'Mode', 'Car', 'Device', 'Screen', 'Session', 'PlaySec', 'FPS', 'Detail'];
var ERROR_HEADERS = ['Timestamp', 'Player', 'Message', 'Source', 'Car', 'Mode', 'Device', 'Session'];

/**
 * RUN THIS FIRST in the Apps Script editor to initialize sheets & Script Properties.
 */
function setupAnalytics() {
  var ss = getSpreadsheet();
  getOrCreateSheet(ss, SHEET_EVENTS, EVENT_HEADERS);
  getOrCreateSheet(ss, SHEET_ERRORS, ERROR_HEADERS);
  var props = PropertiesService.getScriptProperties();
  props.setProperty('SHEET_ID', ss.getId());
  Logger.log('AURÉVOLT DRIVE Analytics Ready!');
  Logger.log('Spreadsheet URL: ' + ss.getUrl());
  Logger.log('Events tab: ' + SHEET_EVENTS + ' | Errors tab: ' + SHEET_ERRORS);
  return { ok: true, sheetId: ss.getId(), url: ss.getUrl() };
}

function getSpreadsheet() {
  var active = null;
  try { active = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) {}
  if (active) return active;
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (e) { Logger.log('Re-creating sheet: ' + e); }
  }
  var ss = SpreadsheetApp.create('AUREVOLT DRIVE Telemetry');
  props.setProperty('SHEET_ID', ss.getId());
  return ss;
}

/**
 * Safe helper: validates or creates a sheet tab & ensures headers match.
 * If called directly without arguments from the editor, falls back safely.
 */
function getOrCreateSheet(ss, name, headers) {
  var targetSs = ss && typeof ss.getSheetByName === 'function' ? ss : getSpreadsheet();
  var targetName = name || SHEET_EVENTS;
  var targetHeaders = Array.isArray(headers) && headers.length ? headers : EVENT_HEADERS;
  var sh = targetSs.getSheetByName(targetName);
  if (!sh) {
    sh = targetSs.insertSheet(targetName);
    sh.appendRow(targetHeaders);
    sh.getRange(1, 1, 1, targetHeaders.length).setFontWeight('bold');
    sh.setFrozenRows(1);
    return sh;
  }
  if (sh.getLastRow() === 0) {
    sh.appendRow(targetHeaders);
    sh.getRange(1, 1, 1, targetHeaders.length).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else {
    var cur = sh.getRange(1, 1, 1, targetHeaders.length).getValues()[0];
    var missing = false;
    for (var i = 0; i < targetHeaders.length; i++) {
      if (!cur[i]) { cur[i] = targetHeaders[i]; missing = true; }
    }
    if (missing) sh.getRange(1, 1, 1, targetHeaders.length).setValues([cur]).setFontWeight('bold');
  }
  return sh;
}

function cleanStr(v, maxLen) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen || 120);
}

function cleanNum(v, lo, hi) {
  var n = Number(v);
  if (!isFinite(n)) return 0;
  return Math.max(lo || 0, Math.min(hi || 86400, Math.round(n)));
}

function isAuthorized(e) {
  var expected = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!expected) return true;
  var got = e && e.parameter ? String(e.parameter.key || '') : '';
  return got === expected;
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var data = JSON.parse(raw);
    var ss = getSpreadsheet();
    var ts = new Date().toISOString();
    var type = cleanStr(data.type || 'session', 24);
    var name = cleanStr(data.name || 'Driver', 32);
    var mode = cleanStr(data.mode || 'Open World', 40);
    var car = cleanStr(data.car || 'Montclair 130', 40);
    var device = cleanStr(data.device || 'Desktop', 24);
    var screen = cleanStr(data.screen || '', 24);
    var session = cleanStr(data.session || '', 40);
    var playSec = cleanNum(data.playSec, 0, 86400);
    var fps = cleanNum(data.fps, 0, 240);
    var detail = cleanStr(data.detail || '', 240);

    if (type === 'error') {
      var errSh = getOrCreateSheet(ss, SHEET_ERRORS, ERROR_HEADERS);
      errSh.appendRow([ts, name, cleanStr(data.message || detail, 300), cleanStr(data.source || '', 180), car, mode, device, session]);
    } else {
      var evSh = getOrCreateSheet(ss, SHEET_EVENTS, EVENT_HEADERS);
      evSh.appendRow([ts, name, type, mode, car, device, screen, session, playSec, fps, detail]);
    }

    CacheService.getScriptCache().remove('av_dash_all');
    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    Logger.log('doPost error: ' + err);
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) })).setMimeType(ContentService.MimeType.JSON);
  }
}

function countMap(rows, idx, filterFn) {
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    if (filterFn && !filterFn(rows[i])) continue;
    var k = String(rows[i][idx] || 'Unknown');
    map[k] = (map[k] || 0) + 1;
  }
  return Object.keys(map)
    .map(function (k) { return { label: k, count: map[k] }; })
    .sort(function (a, b) { return b.count - a.count; });
}

function getDashboardData(rangeDays) {
  var days = Number(rangeDays) || 0;
  var cacheKey = 'av_dash_' + days;
  var cache = CacheService.getScriptCache();
  try {
    var hit = cache.get(cacheKey);
    if (hit) return JSON.parse(hit);
  } catch (e) {}

  var ss = getSpreadsheet();
  var evSh = getOrCreateSheet(ss, SHEET_EVENTS, EVENT_HEADERS);
  var errSh = getOrCreateSheet(ss, SHEET_ERRORS, ERROR_HEADERS);
  var evVals = evSh.getLastRow() > 1 ? evSh.getRange(2, 1, evSh.getLastRow() - 1, EVENT_HEADERS.length).getValues() : [];
  var errVals = errSh.getLastRow() > 1 ? errSh.getRange(2, 1, errSh.getLastRow() - 1, ERROR_HEADERS.length).getValues() : [];

  var cutoff = days > 0 ? Date.now() - days * 86400000 : 0;
  if (cutoff > 0) {
    evVals = evVals.filter(function (r) { return new Date(r[0]).getTime() >= cutoff; });
    errVals = errVals.filter(function (r) { return new Date(r[0]).getTime() >= cutoff; });
  }

  var players = {}, sessions = {}, active = {}, dayBuckets = {};
  var totalPlaySec = 0, fpsSum = 0, fpsCnt = 0;
  var activeCut = Date.now() - 15 * 60000;

  for (var i = 0; i < evVals.length; i++) {
    var r = evVals[i];
    var tsMs = new Date(r[0]).getTime();
    if (r[1]) players[String(r[1])] = (players[String(r[1])] || 0) + 1;
    if (r[7]) sessions[String(r[7])] = true;
    if (tsMs >= activeCut && r[1]) active[String(r[1])] = true;
    totalPlaySec += Number(r[8]) || 0;
    var f = Number(r[9]) || 0;
    if (f > 0 && f <= 240) { fpsSum += f; fpsCnt++; }
    var day = String(r[0] || '').slice(0, 10);
    if (day) dayBuckets[day] = (dayBuckets[day] || 0) + 1;
  }

  var result = {
    generatedAt: new Date().toISOString(),
    rangeDays: days,
    totals: {
      events: evVals.length,
      sessions: Object.keys(sessions).length,
      uniquePlayers: Object.keys(players).length,
      activeNow: Object.keys(active).length,
      playMinutes: Math.round(totalPlaySec / 60),
      avgFps: fpsCnt ? Math.round(fpsSum / fpsCnt) : 0,
      errors: errVals.length
    },
    modes: countMap(evVals, 3),
    carsAll: countMap(evVals, 4),
    carsSelected: countMap(evVals, 4, function (r) { return String(r[2]) === 'car'; }),
    carsDriven: countMap(evVals, 4, function (r) { return String(r[2]) === 'heartbeat' || String(r[2]) === 'session'; }),
    devices: countMap(evVals, 5),
    topPlayers: Object.keys(players).map(function (k) { return { label: k, count: players[k] }; }).sort(function (a, b) { return b.count - a.count; }).slice(0, 10),
    trend: Object.keys(dayBuckets).sort().slice(-14).map(function (d) { return { label: d.slice(5), count: dayBuckets[d] }; }),
    recentEvents: evVals.slice(-30).reverse().map(function (r) {
      return { ts: String(r[0]), player: String(r[1]), event: String(r[2]), mode: String(r[3]), car: String(r[4]), device: String(r[5]), fps: Number(r[9]) || 0, playSec: Number(r[8]) || 0 };
    }),
    recentErrors: errVals.slice(-25).reverse().map(function (r) {
      return { ts: String(r[0]), player: String(r[1]), message: String(r[2]), source: String(r[3]), car: String(r[4]), mode: String(r[5]), device: String(r[6]) };
    })
  };
  try { cache.put(cacheKey, JSON.stringify(result), 30); } catch (e) {}
  return result;
}

function doGet(e) {
  if (!isAuthorized(e)) {
    return HtmlService.createHtmlOutput('<h2 style="font-family:sans-serif;color:#e7be7c;background:#080a0d;padding:40px">403 · Admin Key Required</h2>');
  }
  if (e && e.parameter && e.parameter.format === 'json') {
    return ContentService.createTextOutput(JSON.stringify(getDashboardData(e.parameter.days))).setMimeType(ContentService.MimeType.JSON);
  }
  return HtmlService.createHtmlOutput(renderDashboardHtml())
    .setTitle('AURÉVOLT DRIVE · Telemetry Command')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function renderDashboardHtml() {
  return [
'<!doctype html><html lang="en"><head><meta charset="utf-8">',
'<meta name="viewport" content="width=device-width,initial-scale=1">',
'<title>AURÉVOLT DRIVE · Telemetry Command</title>',
'<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js"></script>',
'<style>',
':root{--bg:#06080c;--card:rgba(15,19,26,.78);--line:rgba(231,190,124,.24);--gold:#e7be7c;--gold2:#ffe6b5;--cyan:#5fd4ff;--rose:#ff6b78;--mint:#4ef0a8;--txt:#f4f7fb;--mut:#9aa7b8}',
'*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 80% -10%,rgba(231,190,124,.12),transparent 42rem),var(--bg);color:var(--txt);font:14px/1.5 Inter,system-ui,-apple-system,sans-serif;overflow-x:hidden;min-height:100vh}',
'canvas#fx{position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;opacity:.45}',
'.wrap{position:relative;z-index:1;max-width:1420px;margin:auto;padding:22px 20px 56px}',
'.top{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:18px 22px;border:1px solid var(--line);border-radius:18px;background:linear-gradient(125deg,rgba(22,26,35,.9),rgba(9,12,18,.94));backdrop-filter:blur(18px);box-shadow:0 24px 60px rgba(0,0,0,.55)}',
'.brand small{display:block;color:var(--gold);letter-spacing:.28em;font-size:10px;font-weight:700;text-transform:uppercase}',
'.brand h1{margin:2px 0 0;font-size:clamp(20px,2.8vw,29px);letter-spacing:.03em;background:linear-gradient(90deg,#fff,var(--gold2));-webkit-background-clip:text;-webkit-text-fill-color:transparent}',
'.actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
'.pill{padding:7px 12px;border-radius:99px;border:1px solid var(--line);background:rgba(231,190,124,.08);color:var(--gold2);font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;display:inline-flex;align-items:center;gap:7px}',
'.dot{width:8px;height:8px;border-radius:50%;background:var(--mint);box-shadow:0 0 12px var(--mint);animation:pulse 1.8s infinite}',
'@keyframes pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.45);opacity:.55}}',
'.seg{display:inline-flex;padding:3px;border-radius:99px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04)}',
'.seg button{cursor:pointer;border:0;background:none;color:var(--mut);padding:6px 11px;border-radius:99px;font-weight:700;font-size:11px}',
'.seg button.active{background:rgba(231,190,124,.22);color:var(--gold2)}',
'button.btn{cursor:pointer;border:1px solid var(--gold);background:linear-gradient(100deg,#b8873d,#f2cf88,#c89646);color:#111418;padding:8px 15px;border-radius:99px;font-weight:800;font-size:11.5px;letter-spacing:.08em;text-transform:uppercase}',
'button.btn.ghost{background:rgba(255,255,255,.05);color:#e6ebf2;border-color:rgba(255,255,255,.2)}',
'.kpis{display:grid;grid-template-columns:repeat(6,1fr);gap:12px;margin:16px 0}',
'.kpi{position:relative;overflow:hidden;padding:16px;border-radius:14px;background:var(--card);border:1px solid rgba(255,255,255,.11);backdrop-filter:blur(14px)}',
'.kpi span{font-size:9.5px;letter-spacing:.18em;text-transform:uppercase;color:var(--mut);font-weight:700}',
'.kpi strong{display:block;font-size:clamp(22px,2.5vw,32px);margin-top:6px;line-height:1;font-variant-numeric:tabular-nums}',
'.kpi.err strong{color:var(--rose)}.kpi.mint strong{color:var(--mint)}.kpi.gold strong{color:var(--gold2)}',
'.grid2{display:grid;grid-template-columns:1.35fr 1fr;gap:12px;margin-bottom:12px}',
'.grid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-bottom:12px}',
'.card{padding:16px 18px;border-radius:15px;background:var(--card);border:1px solid rgba(255,255,255,.11);backdrop-filter:blur(14px)}',
'.card h2{margin:0 0 10px;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:var(--gold);display:flex;align-items:center;gap:8px}',
'.card h2:before{content:"";width:12px;height:2px;background:var(--gold)}',
'.chartbox{position:relative;height:220px}',
'table{width:100%;border-collapse:collapse;font-size:12px}',
'th{text-align:left;padding:7px 5px;color:var(--mut);font-size:9.5px;letter-spacing:.14em;text-transform:uppercase;border-bottom:1px solid rgba(255,255,255,.1)}',
'td{padding:8px 5px;border-bottom:1px solid rgba(255,255,255,.05);vertical-align:top;word-break:break-word}',
'.tag{display:inline-block;padding:2px 7px;border-radius:99px;font-size:10px;font-weight:700;background:rgba(231,190,124,.14);color:var(--gold2)}',
'.tag.err{background:rgba(255,107,120,.16);color:#ff9aa3}',
'.empty{color:var(--mut);padding:18px 0;text-align:center;font-style:italic}',
'.priv{margin-top:16px;text-align:center;color:var(--mut);font-size:11.5px}',
'@media(max-width:1100px){.kpis{grid-template-columns:repeat(3,1fr)}.grid3{grid-template-columns:1fr 1fr}.grid2{grid-template-columns:1fr}}',
'@media(max-width:600px){.kpis,.grid3{grid-template-columns:1fr 1fr}}',
'</style></head><body>',
'<canvas id="fx"></canvas>',
'<div class="wrap">',
' <div class="top"><div class="brand"><small>SOOBAN TALHA TECHNOLOGIES · VFX TELEMETRY</small><h1>AURÉVOLT DRIVE Command Center</h1></div>',
' <div class="actions"><span class="pill"><i class="dot"></i>Live</span><div class="seg" id="rng"><button data-d="0" class="active">All</button><button data-d="1">24h</button><button data-d="7">7d</button><button data-d="14">14d</button></div><button class="btn ghost" onclick="exportCsv()">CSV</button><button class="btn" onclick="load()">Refresh</button></div></div>',
' <div class="kpis">',
'  <div class="kpi"><span>Total Players</span><strong id="kPly">0</strong></div>',
'  <div class="kpi mint"><span>Active (15m)</span><strong id="kAct">0</strong></div>',
'  <div class="kpi"><span>Sessions</span><strong id="kSes">0</strong></div>',
'  <div class="kpi gold"><span>Playtime (min)</span><strong id="kMin">0</strong></div>',
'  <div class="kpi"><span>Avg FPS</span><strong id="kFps">0</strong></div>',
'  <div class="kpi err"><span>Errors</span><strong id="kErr">0</strong></div>',
' </div>',
' <div class="grid2">',
'  <div class="card"><h2>Activity Trend</h2><div class="chartbox"><canvas id="cTrend"></canvas></div></div>',
'  <div class="card"><h2>Most Selected vs Driven Cars</h2><div class="chartbox"><canvas id="cCars"></canvas></div></div>',
' </div>',
' <div class="grid3">',
'  <div class="card"><h2>Popular Game Modes</h2><div class="chartbox"><canvas id="cModes"></canvas></div></div>',
'  <div class="card"><h2>Device Split</h2><div class="chartbox"><canvas id="cDev"></canvas></div></div>',
'  <div class="card"><h2>Top Drivers</h2><div id="topPlayers"></div></div>',
' </div>',
' <div class="grid2">',
'  <div class="card"><h2>Recent Activity</h2><div style="overflow:auto;max-height:340px"><table><thead><tr><th>Time</th><th>Driver</th><th>Event</th><th>Mode</th><th>Car</th><th>FPS</th></tr></thead><tbody id="tbEv"></tbody></table></div></div>',
'  <div class="card"><h2>Runtime Error Radar</h2><div style="overflow:auto;max-height:340px"><table><thead><tr><th>Time</th><th>Driver</th><th>Error</th><th>Car / Mode</th></tr></thead><tbody id="tbErr"></tbody></table></div></div>',
' </div>',
' <div class="priv">Privacy-first telemetry · Collects display nickname, mode, vehicle, device class, playtime, FPS sample &amp; JS error summaries only.</div>',
'</div>',
'<script>',
'var charts={}, lastData=null, curDays=0, GOLD=["#e7be7c","#5fd4ff","#4ef0a8","#b495ff","#ff8b6b","#ffd890"];',
'function esc(s){return String(s||"").replace(/[&<>"\x27]/g,function(c){return({"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;","\x27":"&#39;"})[c]});}',
'function fmt(t){try{var d=new Date(t);return d.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})+" "+d.toLocaleDateString([],{month:"short",day:"numeric"});}catch(e){return t;}}',
'function mk(id,type,labels,datasets,isPie){if(charts[id])charts[id].destroy();charts[id]=new Chart(document.getElementById(id).getContext("2d"),{type:type,data:{labels:labels,datasets:datasets},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:true,position:"bottom",labels:{color:"#c9d3df",boxWidth:10,font:{size:10.5}}}},scales:isPie?{}:{x:{ticks:{color:"#8fa0b3"},grid:{color:"rgba(255,255,255,.05)"}},y:{beginAtZero:true,ticks:{color:"#8fa0b3",precision:0},grid:{color:"rgba(255,255,255,.06)"}}}}});}',
'function render(d){lastData=d;',
' kPly.textContent=d.totals.uniquePlayers;kAct.textContent=d.totals.activeNow;kSes.textContent=d.totals.sessions;kMin.textContent=d.totals.playMinutes;kFps.textContent=d.totals.avgFps||"—";kErr.textContent=d.totals.errors;',
' mk("cTrend","line",d.trend.map(x=>x.label),[{label:"Events",data:d.trend.map(x=>x.count),borderColor:"#e7be7c",backgroundColor:"rgba(231,190,124,.18)",borderWidth:2.5,fill:true,tension:.38}],false);',
' var names=Array.from(new Set(d.carsAll.map(x=>x.label)));var mSel=Object.fromEntries(d.carsSelected.map(x=>[x.label,x.count]));var mDrv=Object.fromEntries(d.carsDriven.map(x=>[x.label,x.count]));',
' mk("cCars","bar",names,[{label:"Selected",data:names.map(n=>mSel[n]||0),backgroundColor:"#e7be7c"},{label:"Driven",data:names.map(n=>mDrv[n]||0),backgroundColor:"#5fd4ff"}],false);',
' mk("cModes","bar",d.modes.slice(0,6).map(x=>x.label),[{label:"Sessions",data:d.modes.slice(0,6).map(x=>x.count),backgroundColor:GOLD}],false);',
' mk("cDev","doughnut",d.devices.map(x=>x.label),[{data:d.devices.map(x=>x.count),backgroundColor:GOLD,borderColor:"#090c12",borderWidth:2}],true);',
' topPlayers.innerHTML=d.topPlayers.length?"<table>"+d.topPlayers.map((p,i)=>"<tr><td style=\\"color:#e7be7c;width:28px;font-weight:800\\">#"+(i+1)+"</td><td>"+esc(p.label)+"</td><td style=\\"text-align:right;font-weight:700\\">"+p.count+"</td></tr>").join("")+"</table>":"<div class=empty>No drivers yet</div>";',
' tbEv.innerHTML=d.recentEvents.length?d.recentEvents.map(e=>"<tr><td style=\\"white-space:nowrap;color:#8fa0b3\\">"+fmt(e.ts)+"</td><td><b>"+esc(e.player)+"</b></td><td><span class=tag>"+esc(e.event)+"</span></td><td>"+esc(e.mode)+"</td><td>"+esc(e.car)+"</td><td>"+(e.fps||"—")+"</td></tr>").join(""):"<tr><td colspan=6 class=empty>Waiting for telemetry events…</td></tr>";',
' tbErr.innerHTML=d.recentErrors.length?d.recentErrors.map(e=>"<tr><td style=\\"white-space:nowrap;color:#8fa0b3\\">"+fmt(e.ts)+"</td><td>"+esc(e.player)+"</td><td><span class=\\"tag err\\">"+esc(e.message)+"</span></td><td>"+esc(e.car)+" · "+esc(e.mode)+"</td></tr>").join(""):"<tr><td colspan=4 class=empty>Zero runtime errors ✨</td></tr>";',
'}',
'function exportCsv(){if(!lastData)return;var rows=[["Time","Driver","Event","Mode","Car","Device","FPS","PlaySec"]].concat(lastData.recentEvents.map(e=>[e.ts,e.player,e.event,e.mode,e.car,e.device,e.fps,e.playSec]));var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([rows.map(r=>r.map(v=>JSON.stringify(v)).join(",")).join("\\n")],{type:"text/csv"}));a.download="aurevolt-telemetry.csv";a.click();}',
'function load(){if(typeof google!=="undefined"&&google.script&&google.script.run){google.script.run.withSuccessHandler(render).getDashboardData(curDays);}else{fetch("?format=json&days="+curDays).then(r=>r.json()).then(render);}}',
'document.getElementById("rng").addEventListener("click",e=>{var b=e.target.closest("button");if(!b)return;curDays=Number(b.dataset.d);document.querySelectorAll("#rng button").forEach(x=>x.classList.toggle("active",x===b));load();});',
'load();setInterval(load,30000);',
'(function(){var cv=document.getElementById("fx"),cx=cv.getContext("2d"),pts=[];function rs(){cv.width=innerWidth;cv.height=innerHeight}rs();addEventListener("resize",rs);for(var i=0;i<50;i++)pts.push({x:Math.random()*innerWidth,y:Math.random()*innerHeight,vx:(Math.random()-.5)*.3,vy:(Math.random()-.5)*.3,r:1+Math.random()*1.8});function tick(){cx.clearRect(0,0,cv.width,cv.height);for(var i=0;i<pts.length;i++){var p=pts[i];p.x=(p.x+p.vx+cv.width)%cv.width;p.y=(p.y+p.vy+cv.height)%cv.height;cx.fillStyle="rgba(231,190,124,.7)";cx.beginPath();cx.arc(p.x,p.y,p.r,0,6.283);cx.fill();for(var j=i+1;j<pts.length;j++){var q=pts[j],dx=p.x-q.x,dy=p.y-q.y,d=Math.hypot(dx,dy);if(d<125){cx.strokeStyle="rgba(231,190,124,"+(0.12*(1-d/125))+")";cx.lineWidth=1;cx.beginPath();cx.moveTo(p.x,p.y);cx.lineTo(q.x,q.y);cx.stroke();}}}requestAnimationFrame(tick);}tick();})();',
'</script></body></html>'
  ].join('\n');
}
