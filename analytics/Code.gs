/**
 * AURÉVOLT DRIVE — SOOBAN TALHA TECHNOLOGIES
 * Ultra-Premium VFX Analytics Backend & Web Dashboard (Google Apps Script)
 *
 * SETUP:
 * 1. Create a new Google Sheet -> Extensions -> Apps Script.
 * 2. Paste this entire file into Code.gs and save.
 * 3. Click Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 4. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 * 5. Put it in your project's `.env` file:
 *      VITE_ANALYTICS_URL="https://script.google.com/macros/s/.../exec"
 * 6. Rebuild & deploy (`npm run build`).
 *
 * Open the Web App URL directly in a browser to view the VFX Analytics Dashboard!
 * Privacy: Only driver display nickname, gameplay event metrics, vehicle/mode counts,
 * device class, and anonymized JS error summaries are recorded (no emails/IPs/passwords).
 */

var SHEET_EVENTS = 'Events';
var SHEET_ERRORS = 'Errors';

function getOrCreateSheet(ss, name, headers) {
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
    sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function getSpreadsheet() {
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (e) {}
  }
  var ss = SpreadsheetApp.create('AUREVOLT DRIVE Analytics');
  props.setProperty('SHEET_ID', ss.getId());
  return ss;
}

function cleanStr(v, maxLen) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen || 120);
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var data = JSON.parse(raw);
    var ss = getSpreadsheet();
    var ts = new Date().toISOString();
    var type = cleanStr(data.type || 'event', 24);
    var name = cleanStr(data.name || 'Driver', 32);
    var mode = cleanStr(data.mode || 'Open World', 40);
    var car = cleanStr(data.car || 'Montclair 130', 40);
    var device = cleanStr(data.device || 'Desktop', 24);
    var screen = cleanStr(data.screen || '', 24);
    var session = cleanStr(data.session || '', 40);
    var detail = cleanStr(data.detail || '', 240);

    if (type === 'error') {
      var errSh = getOrCreateSheet(ss, SHEET_ERRORS, ['Timestamp', 'Player', 'Message', 'Source', 'Car', 'Mode', 'Device', 'Session']);
      errSh.appendRow([ts, name, cleanStr(data.message || detail, 300), cleanStr(data.source || '', 180), car, mode, device, session]);
    } else {
      var evSh = getOrCreateSheet(ss, SHEET_EVENTS, ['Timestamp', 'Player', 'Event', 'Mode', 'Car', 'Device', 'Screen', 'Session', 'Detail']);
      evSh.appendRow([ts, name, type, mode, car, device, screen, session, detail]);
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) })).setMimeType(ContentService.MimeType.JSON);
  }
}

function countMap(rows, idx) {
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var k = String(rows[i][idx] || 'Unknown');
    map[k] = (map[k] || 0) + 1;
  }
  return Object.keys(map).map(function (k) { return { label: k, count: map[k] }; }).sort(function (a, b) { return b.count - a.count; });
}

function getDashboardData() {
  var ss = getSpreadsheet();
  var evSh = getOrCreateSheet(ss, SHEET_EVENTS, ['Timestamp', 'Player', 'Event', 'Mode', 'Car', 'Device', 'Screen', 'Session', 'Detail']);
  var errSh = getOrCreateSheet(ss, SHEET_ERRORS, ['Timestamp', 'Player', 'Message', 'Source', 'Car', 'Mode', 'Device', 'Session']);
  var evVals = evSh.getLastRow() > 1 ? evSh.getRange(2, 1, evSh.getLastRow() - 1, 9).getValues() : [];
  var errVals = errSh.getLastRow() > 1 ? errSh.getRange(2, 1, errSh.getLastRow() - 1, 8).getValues() : [];

  var players = {};
  var sessions = {};
  var dayBuckets = {};
  for (var i = 0; i < evVals.length; i++) {
    var r = evVals[i];
    if (r[1]) players[String(r[1])] = (players[String(r[1])] || 0) + 1;
    if (r[7]) sessions[String(r[7])] = true;
    var day = String(r[0] || '').slice(0, 10);
    if (day) dayBuckets[day] = (dayBuckets[day] || 0) + 1;
  }

  var topPlayers = Object.keys(players).map(function (k) { return { label: k, count: players[k] }; }).sort(function (a, b) { return b.count - a.count; }).slice(0, 10);
  var trendDays = Object.keys(dayBuckets).sort().slice(-14).map(function (d) { return { label: d.slice(5), count: dayBuckets[d] }; });

  return {
    generatedAt: new Date().toISOString(),
    totals: {
      events: evVals.length,
      sessions: Object.keys(sessions).length || evVals.length,
      uniquePlayers: Object.keys(players).length,
      errors: errVals.length
    },
    modes: countMap(evVals, 3),
    cars: countMap(evVals, 4),
    devices: countMap(evVals, 5),
    topPlayers: topPlayers,
    trend: trendDays,
    recentEvents: evVals.slice(-25).reverse().map(function (r) {
      return { ts: String(r[0]), player: String(r[1]), event: String(r[2]), mode: String(r[3]), car: String(r[4]), device: String(r[5]), detail: String(r[8]) };
    }),
    recentErrors: errVals.slice(-20).reverse().map(function (r) {
      return { ts: String(r[0]), player: String(r[1]), message: String(r[2]), source: String(r[3]), car: String(r[4]), mode: String(r[5]), device: String(r[6]) };
    })
  };
}

function doGet(e) {
  if (e && e.parameter && e.parameter.format === 'json') {
    return ContentService.createTextOutput(JSON.stringify(getDashboardData())).setMimeType(ContentService.MimeType.JSON);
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
':root{--bg:#06080c;--card:rgba(15,19,26,.76);--line:rgba(231,190,124,.22);--gold:#e7be7c;--gold2:#ffe6b5;--cyan:#5fd4ff;--rose:#ff6b78;--txt:#f4f7fb;--mut:#9aa7b8}',
'*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--txt);font:14px/1.5 Inter,system-ui,-apple-system,sans-serif;overflow-x:hidden;min-height:100vh}',
'canvas#fx{position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;opacity:.55}',
'.wrap{position:relative;z-index:1;max-width:1380px;margin:auto;padding:24px 22px 60px}',
'.top{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:18px 22px;border:1px solid var(--line);border-radius:18px;background:linear-gradient(125deg,rgba(22,26,35,.88),rgba(9,12,18,.92));backdrop-filter:blur(18px);box-shadow:0 24px 60px rgba(0,0,0,.55)}',
'.brand small{display:block;color:var(--gold);letter-spacing:.28em;font-size:10px;font-weight:700;text-transform:uppercase}',
'.brand h1{margin:2px 0 0;font-size:clamp(22px,3vw,30px);letter-spacing:.04em;background:linear-gradient(90deg,#fff,var(--gold2));-webkit-background-clip:text;-webkit-text-fill-color:transparent}',
'.actions{display:flex;align-items:center;gap:10px}',
'.pill{padding:7px 14px;border-radius:99px;border:1px solid var(--line);background:rgba(231,190,124,.09);color:var(--gold2);font-size:11.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;display:inline-flex;align-items:center;gap:7px}',
'.dot{width:8px;height:8px;border-radius:50%;background:#3ef0a0;box-shadow:0 0 12px #3ef0a0;animation:pulse 1.8s infinite}',
'@keyframes pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.45);opacity:.6}}',
'button.btn{cursor:pointer;border:1px solid var(--gold);background:linear-gradient(100deg,#b8873d,#f2cf88,#c89646);color:#111418;padding:9px 18px;border-radius:10px;font-weight:800;font-size:12px;letter-spacing:.1em;text-transform:uppercase;transition:transform .16s,filter .16s}',
'button.btn:hover{transform:translateY(-1px);filter:brightness(1.08)}',
'.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin:18px 0}',
'.kpi{position:relative;overflow:hidden;padding:20px;border-radius:16px;background:var(--card);border:1px solid rgba(255,255,255,.11);backdrop-filter:blur(16px);transition:border-color .2s,transform .2s}',
'.kpi:hover{border-color:var(--line);transform:translateY(-2px)}',
'.kpi:after{content:"";position:absolute;inset:auto -25% -60% auto;width:130px;height:130px;border-radius:50%;background:radial-gradient(circle,rgba(231,190,124,.22),transparent 70%)}',
'.kpi span{font-size:10.5px;letter-spacing:.2em;text-transform:uppercase;color:var(--mut);font-weight:700}',
'.kpi strong{display:block;font-size:clamp(28px,3.2vw,42px);margin-top:6px;line-height:1;font-variant-numeric:tabular-nums;color:#fff}',
'.kpi.err strong{color:var(--rose)}',
'.grid2{display:grid;grid-template-columns:1.35fr 1fr;gap:14px;margin-bottom:14px}',
'.grid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px;margin-bottom:14px}',
'.card{padding:18px 20px;border-radius:16px;background:var(--card);border:1px solid rgba(255,255,255,.11);backdrop-filter:blur(16px)}',
'.card h2{margin:0 0 12px;font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:var(--gold);display:flex;align-items:center;gap:8px}',
'.card h2:before{content:"";width:12px;height:2px;background:var(--gold)}',
'.chartbox{position:relative;height:240px}',
'table{width:100%;border-collapse:collapse;font-size:12.5px}',
'th{text-align:left;padding:8px 6px;color:var(--mut);font-size:10px;letter-spacing:.16em;text-transform:uppercase;border-bottom:1px solid rgba(255,255,255,.1)}',
'td{padding:9px 6px;border-bottom:1px solid rgba(255,255,255,.05);vertical-align:top;word-break:break-word}',
'tr:hover td{background:rgba(231,190,124,.045)}',
'.tag{display:inline-block;padding:2px 8px;border-radius:99px;font-size:10.5px;font-weight:700;background:rgba(231,190,124,.14);color:var(--gold2)}',
'.tag.err{background:rgba(255,107,120,.16);color:#ff9aa3}',
'.empty{color:var(--mut);padding:20px 0;text-align:center;font-style:italic}',
'@media(max-width:980px){.kpis,.grid3{grid-template-columns:1fr 1fr}.grid2{grid-template-columns:1fr}}',
'@media(max-width:560px){.kpis,.grid3{grid-template-columns:1fr}}',
'</style></head><body>',
'<canvas id="fx"></canvas>',
'<div class="wrap">',
' <div class="top"><div class="brand"><small>SOOBAN TALHA TECHNOLOGIES · LIVE TELEMETRY</small><h1>AURÉVOLT DRIVE Command Center</h1></div>',
' <div class="actions"><span class="pill"><i class="dot"></i>Live Sync</span><span id="stamp" class="pill">—</span><button class="btn" onclick="load()">Refresh</button></div></div>',
' <div class="kpis">',
'  <div class="kpi"><span>Total Events</span><strong id="kEv">0</strong></div>',
'  <div class="kpi"><span>Sessions</span><strong id="kSes">0</strong></div>',
'  <div class="kpi"><span>Unique Drivers</span><strong id="kPly">0</strong></div>',
'  <div class="kpi err"><span>Errors Caught</span><strong id="kErr">0</strong></div>',
' </div>',
' <div class="grid2">',
'  <div class="card"><h2>Activity Trend (14 Days)</h2><div class="chartbox"><canvas id="cTrend"></canvas></div></div>',
'  <div class="card"><h2>Popular Vehicles</h2><div class="chartbox"><canvas id="cCars"></canvas></div></div>',
' </div>',
' <div class="grid3">',
'  <div class="card"><h2>Popular Game Modes</h2><div class="chartbox"><canvas id="cModes"></canvas></div></div>',
'  <div class="card"><h2>Device Split</h2><div class="chartbox"><canvas id="cDev"></canvas></div></div>',
'  <div class="card"><h2>Top Drivers</h2><div id="topPlayers"></div></div>',
' </div>',
' <div class="grid2">',
'  <div class="card"><h2>Live Events Feed</h2><div style="overflow:auto;max-height:360px"><table><thead><tr><th>Time</th><th>Driver</th><th>Event</th><th>Mode</th><th>Car</th><th>Device</th></tr></thead><tbody id="tbEv"></tbody></table></div></div>',
'  <div class="card"><h2>Runtime Error Radar</h2><div style="overflow:auto;max-height:360px"><table><thead><tr><th>Time</th><th>Driver</th><th>Error</th><th>Car / Mode</th></tr></thead><tbody id="tbErr"></tbody></table></div></div>',
' </div>',
'</div>',
'<script>',
'var charts={};var GOLD=["#e7be7c","#5fd4ff","#7ef2b8","#b495ff","#ff8b6b","#ffd890"];',
'function esc(s){return String(s||"").replace(/[&<>"\x27]/g,function(c){return({"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;","\x27":"&#39;"})[c]});}',
'function fmtTime(t){try{var d=new Date(t);return d.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})+" "+d.toLocaleDateString([],{month:"short",day:"numeric"});}catch(e){return t;}}',
'function mkChart(id,type,labels,vals,extra){if(charts[id])charts[id].destroy();var ctx=document.getElementById(id).getContext("2d");charts[id]=new Chart(ctx,{type:type,data:{labels:labels,datasets:[Object.assign({data:vals,backgroundColor:type==="line"?"rgba(231,190,124,.18)":GOLD,borderColor:type==="line"?"#e7be7c":"#090c12",borderWidth:type==="line"?2.5:1.5,fill:type==="line",tension:.38,pointRadius:3.5,pointBackgroundColor:"#ffe6b5"},extra||{})]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:type==="doughnut"||type==="pie",position:"bottom",labels:{color:"#c9d3df",boxWidth:10,font:{size:11}}}},scales:type==="doughnut"||type==="pie"?{}:{x:{ticks:{color:"#8fa0b3"},grid:{color:"rgba(255,255,255,.05)"}},y:{beginAtZero:true,ticks:{color:"#8fa0b3",precision:0},grid:{color:"rgba(255,255,255,.06)"}}}}});}',
'function animNum(el,target){var cur=Number(el.textContent.replace(/,/g,""))||0;var step=0;var timer=setInterval(function(){step++;var v=Math.round(cur+(target-cur)*(step/18));el.textContent=v.toLocaleString();if(step>=18){el.textContent=target.toLocaleString();clearInterval(timer);}},20);}',
'function render(d){',
' document.getElementById("stamp").textContent=new Date(d.generatedAt).toLocaleTimeString();',
' animNum(document.getElementById("kEv"),d.totals.events);',
' animNum(document.getElementById("kSes"),d.totals.sessions);',
' animNum(document.getElementById("kPly"),d.totals.uniquePlayers);',
' animNum(document.getElementById("kErr"),d.totals.errors);',
' mkChart("cTrend","line",d.trend.map(function(x){return x.label}),d.trend.map(function(x){return x.count}));',
' mkChart("cCars","doughnut",d.cars.map(function(x){return x.label}),d.cars.map(function(x){return x.count}));',
' mkChart("cModes","bar",d.modes.slice(0,6).map(function(x){return x.label}),d.modes.slice(0,6).map(function(x){return x.count}));',
' mkChart("cDev","pie",d.devices.map(function(x){return x.label}),d.devices.map(function(x){return x.count}));',
' document.getElementById("topPlayers").innerHTML=d.topPlayers.length?"<table>"+d.topPlayers.map(function(p,i){return "<tr><td style=\\"color:#e7be7c;width:28px;font-weight:800\\">#"+(i+1)+"</td><td>"+esc(p.label)+"</td><td style=\\"text-align:right;font-weight:700\\">"+p.count+"</td></tr>"}).join("")+"</table>":"<div class=\\"empty\\">No drivers yet</div>";',
' document.getElementById("tbEv").innerHTML=d.recentEvents.length?d.recentEvents.map(function(e){return "<tr><td style=\\"white-space:nowrap;color:#8fa0b3\\">"+fmtTime(e.ts)+"</td><td><b>"+esc(e.player)+"</b></td><td><span class=\\"tag\\">"+esc(e.event)+"</span></td><td>"+esc(e.mode)+"</td><td>"+esc(e.car)+"</td><td>"+esc(e.device)+"</td></tr>"}).join(""):"<tr><td colspan=6 class=\\"empty\\">Waiting for telemetry events…</td></tr>";',
' document.getElementById("tbErr").innerHTML=d.recentErrors.length?d.recentErrors.map(function(e){return "<tr><td style=\\"white-space:nowrap;color:#8fa0b3\\">"+fmtTime(e.ts)+"</td><td>"+esc(e.player)+"</td><td><span class=\\"tag err\\">"+esc(e.message)+"</span></td><td>"+esc(e.car)+" · "+esc(e.mode)+"</td></tr>"}).join(""):"<tr><td colspan=4 class=\\"empty\\">Zero runtime errors reported ✨</td></tr>";',
'}',
'function load(){if(typeof google!=="undefined"&&google.script&&google.script.run){google.script.run.withSuccessHandler(render).getDashboardData();}else{fetch("?format=json").then(function(r){return r.json()}).then(render);}}',
'load();setInterval(load,30000);',
'(function(){var cv=document.getElementById("fx"),cx=cv.getContext("2d"),pts=[];function rs(){cv.width=innerWidth;cv.height=innerHeight}rs();addEventListener("resize",rs);for(var i=0;i<54;i++)pts.push({x:Math.random()*innerWidth,y:Math.random()*innerHeight,vx:(Math.random()-.5)*.35,vy:(Math.random()-.5)*.35,r:1+Math.random()*2});function tick(){cx.clearRect(0,0,cv.width,cv.height);for(var i=0;i<pts.length;i++){var p=pts[i];p.x=(p.x+p.vx+cv.width)%cv.width;p.y=(p.y+p.vy+cv.height)%cv.height;cx.fillStyle="rgba(231,190,124,.75)";cx.beginPath();cx.arc(p.x,p.y,p.r,0,6.283);cx.fill();for(var j=i+1;j<pts.length;j++){var q=pts[j],dx=p.x-q.x,dy=p.y-q.y,d=Math.hypot(dx,dy);if(d<135){cx.strokeStyle="rgba(231,190,124,"+(0.14*(1-d/135))+")";cx.lineWidth=1;cx.beginPath();cx.moveTo(p.x,p.y);cx.lineTo(q.x,q.y);cx.stroke();}}}requestAnimationFrame(tick);}tick();})();',
'</script></body></html>'
  ].join('\n');
}
