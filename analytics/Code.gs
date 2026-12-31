/**
 * AURÉVOLT DRIVE · SOOBAN TALHA TECHNOLOGIES
 * Run setupAnalytics once in the editor, then update the existing web app deployment.
 * Spreadsheet access controls the dashboard. The public URL returns status only.
 */
var SCHEMA = 2;
var tabs = {
  Events:['Timestamp','Player','Event','Mode','Car','Device','Screen','Session','PlaySec','FPS','Detail','Player ID','Event ID','Metres'],
  Errors:['Timestamp','Player','Message','Source','Car','Mode','Device','Session','Player ID','Event ID'],
  Sessions:['Session ID','Player ID','Driver','Started','Last seen','Mode','Car','Device','Seconds','Metres','FPS','Last event','Sequence','Errors'],
  Players:['Player ID','Driver','First seen','Last seen','Sessions','Time · h','Distance · km','Best FPS','Last car','Last device']
};
function setupAnalytics(){return installDashboard_()}
function onOpen(){
  SpreadsheetApp.getUi().createMenu('AURÉVOLT').addItem('Open dashboard','openDashboard').addItem('Refresh layout','setupAnalytics').addToUi();
}
function openDashboard(){var ss=book_();ss.setActiveSheet(ss.getSheetByName('Drive HQ'))}
function book_(){
  var id=PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if(!id)throw Error('Run setupAnalytics in the editor first');
  return SpreadsheetApp.openById(id);
}
function installDashboard_(){
  var lock=LockService.getScriptLock();lock.waitLock(20000);
  try {
    var props=PropertiesService.getScriptProperties();
    var ss=props.getProperty('SHEET_ID')?book_():SpreadsheetApp.getActiveSpreadsheet();
    if(!ss)throw Error('Open the game Sheet and use Extensions > Apps Script, or set SHEET_ID in script properties.');
    props.setProperty('SHEET_ID',ss.getId());
    Object.keys(tabs).forEach(function(key){
      var head=tabs[key],sh=ss.getSheetByName(key)||ss.insertSheet(key);
      var row=sh.getRange(1,1,1,head.length),prior=row.getValues()[0];
      if(prior.some(function(h,i){return h && h!==head[i]})){
        // Keep older schemas intact. Only rotate our own known legacy event logs.
        if((key!=='Events'&&key!=='Errors')||String(prior[0]).toLowerCase()!=='timestamp')throw Error('Conflicting tab '+key);
        sh.setName(key+' archive '+Date.now());
        sh=ss.insertSheet(key);
        row=sh.getRange(1,1,1,head.length);
      }
      row.setValues([head]).setBackground('#112438').setFontColor('#93e4da').setFontWeight('bold').setVerticalAlignment('middle');
      sh.setRowHeight(1,38);sh.setFrozenRows(1);sh.setTabColor(key==='Errors'?'#e37564':'#36b4a9');
      sh.setColumnWidths(1,head.length,132);
      head.forEach(function(title,i){
        if(/ID|Session$/.test(title))sh.setColumnWidth(i+1,320);
        if(/seen|Started|Timestamp/.test(title)){sh.setColumnWidth(i+1,166);sh.getRange(2,i+1,sh.getMaxRows()-1,1).setNumberFormat('dd mmm yy  hh:mm:ss')}
      });
      if(!sh.getFilter())sh.getRange(1,1,sh.getMaxRows(),head.length).createFilter();
    });
    dashboard_(ss);
    SpreadsheetApp.flush();
    var visible=ss.getSheetByName('Drive HQ').getRange('A1:L34').getDisplayValues();
    if(visible.some(function(row){return row.some(function(cell){return /^#(REF!|ERROR!|VALUE!|NAME\?|DIV\/0!)/.test(cell)})}))throw Error('Dashboard formula error');
    props.setProperty('AV_SCHEMA',String(SCHEMA));
    Logger.log(ss.getUrl());
    return ss.getUrl();
  } finally {lock.releaseLock()}
}
function dashboard_(ss){
  var name='Drive HQ',sh=ss.getSheetByName(name)||ss.insertSheet(name,0);
  if(sh.getLastRow() && sh.getRange('A1').getDisplayValue().indexOf('AURÉVOLT')!==0)throw Error('Existing Drive HQ tab is not managed by this script.');
  sh.getRange('A1:L34').breakApart().clear().setFontFamily('Arial').setBackground('#0b1522').setFontColor('#e3f1f8').setVerticalAlignment('middle');
  sh.setHiddenGridlines(true);sh.setTabColor('#edb980');sh.setFrozenRows(2);
  sh.setColumnWidths(1,12,88);sh.setRowHeights(1,34,28);
  function cell(a,b,value,size,color,bg){
    var r=sh.getRange(a+':'+b).merge().setBackground(bg||'#14273a').setFontSize(size||11).setFontWeight('bold').setFontColor(color||'#ecf7fa').setHorizontalAlignment('center');
    if(typeof value==='string'&&value.charAt(0)==='=')r.setFormula(value);else r.setValue(value);
    return r;
  }
  cell('A1','H2','AURÉVOLT    /    DRIVE HQ',19,'#f7d3a3','#102035');
  cell('I1','L2','SOOBAN TALHA TECHNOLOGIES',10,'#97e7df','#102035');
  var cards=[
    ['DRIVERS','=COUNTA(Players!A2:A)'],['SESSIONS','=COUNTA(Sessions!A2:A)'],
    ['HOURS','=ROUND(SUM(Sessions!I2:I)/3600,1)'],['KILOMETRES','=ROUND(SUM(Sessions!J2:J)/1000,1)'],
    ['ACTIVE · 3 MIN','=COUNTIFS(Sessions!E2:E,">"&NOW()-3/1440,Sessions!L2:L,"<>end",Sessions!L2:L,"<>pause")'],
    ['RETURNING','=COUNTIF(Players!E2:E,">1")'],['MEAN FPS','=IFERROR(ROUND(AVERAGEIF(Sessions!K2:K,">0"),1),0)'],
    ['ERRORS','=COUNTA(Errors!A2:A)']
  ];
  cards.forEach(function(c,i){
    var a='ADGJ'[i%4],b='CFIL'[i%4],r=i<4?4:8;
    cell(a+r,b+r,c[0],10,'#97e7df');
    cell(a+(r+1),b+(r+2),c[1],21,i===7?'#ff9c88':'#ffffff','#192e43');
  });
  cell('A12','F12','SESSIONS    /    14 DAYS',11,'#f7d3a3');
  cell('G12','L12','FLEET    /    LAST VEHICLE',11,'#f7d3a3');
  function bar(row,first,label,count,denom){
    var cols=first?'AB C DE F':'GH I JK L';
    var a=cols.split(' ');
    cell(a[0][0]+row,a[0][1]+row,label,10,'#c3d6e6','#102035');
    var col=a[1]+row;
    sh.getRange(col).setFormula(count).setHorizontalAlignment('center').setFontWeight('bold');
    cell(a[2][0]+row,a[3]+row,'=REPT("▰",ROUND(12*'+col+'/MAX(1,'+denom+'),0))',9,'#51d7c7','#102035').setHorizontalAlignment('left');
  }
  for(var i=0;i<14;i++){
    var day='(TODAY()-'+(13-i)+')';
    bar(i+13,true,'=TEXT('+day+',"ddd  dd mmm")','=COUNTIFS(Sessions!D2:D,">="&'+day+',Sessions!D2:D,"<"&('+day+'+1))','MAX(C13:C26)');
  }
  ['Montclair 130','Altis','Véloce V10'].forEach(function(v,i){bar(i+13,false,v,'=COUNTIF(Sessions!G2:G,"'+v+'")','SUM(I13:I15)')});
  cell('G17','L17','DEVICE    /    SESSIONS',11,'#f7d3a3');
  ['Desktop','Tablet','Mobile'].forEach(function(v,i){bar(i+18,false,v,'=COUNTIF(Sessions!H2:H,"'+v+'")','SUM(I18:I20)')});
  cell('G22','L22','LATEST CHECK-IN',11,'#f7d3a3');
  cell('G23','L24','=IF(COUNT(Sessions!E2:E),TEXT(MAX(Sessions!E2:E),"dd mmm yyyy  hh:mm:ss"),"Waiting for first drive")',15);
  cell('A28','L28','TOP DRIVERS    /    DISTANCE',11,'#f7d3a3');
  ['Driver','Sessions','Hours','Kilometres'].forEach(function(h,i){
    var l='ADGJ'[i],r='CFIL'[i],col=[2,5,6,7][i];
    cell(l+'29',r+'29',h,10,'#97e7df');
    for(var j=1;j<=5;j++)cell(l+(29+j),r+(29+j),'=IFERROR(INDEX(SORT(FILTER(Players!A2:G,Players!A2:A<>""),7,FALSE,1,TRUE),'+j+','+col+'),"")',11,'#e6edf3',j%2?'#102035':'#14273a');
  });
  ss.setRecalculationInterval(SpreadsheetApp.RecalculationInterval.MINUTE);
  ss.setActiveSheet(sh);
}
function json_(data){return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON)}
function doGet(){
  var ready=PropertiesService.getScriptProperties().getProperty('AV_SCHEMA')===String(SCHEMA);
  return json_({ok:ready,ready:ready,schema:SCHEMA});
}
function safe_(v,n){
  var s=String(v==null?'':v).replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,n);
  return /^[=+@-]/.test(s)?"'"+s:s;
}
function bounded_(v,n){return isFinite(Number(v))?Math.max(0,Math.min(n,Math.round(Number(v)))):0}
function find_(sh,col,id){
  var n=sh.getLastRow();
  if(n<2)return 0;
  var match=sh.getRange(2,col,n-1,1).createTextFinder(id).matchEntireCell(true).matchCase(true).findNext();
  return match?match.getRow():0;
}
function write_(sh,r,values){
  if(r>sh.getMaxRows())sh.insertRowsAfter(sh.getMaxRows(),500);
  sh.getRange(r,1,1,values.length).setValues([values]);
}
function doPost(e){
  var lock=LockService.getScriptLock();
  try {
    var raw=e&&e.postData&&e.postData.contents;
    if(!raw||raw.length>2400)return json_({ok:false,error:'size'});
    var p=JSON.parse(raw);
    var valid=/^AV-[0-9a-f]{32}$/;
    if(typeof p.playerId!=='string'||typeof p.session!=='string'||!valid.test(p.playerId)||!valid.test(p.session)||!Number.isInteger(p.seq)||p.seq<1||p.seq>1000000||
       p.eventId!==p.session+'-'+p.seq||!['session','heartbeat','mode','car','pause','error','end'].includes(p.type))
      return json_({ok:false,error:'format'});
    if(!lock.tryLock(7000))return json_({ok:false,error:'busy'});
    var ss=book_(),s=ss.getSheetByName('Sessions'),players=ss.getSheetByName('Players');
    var who=p.playerId,sid=p.session,ts=new Date(),type=p.type,n=safe_(p.name,18)||'Driver';
    var car=safe_(p.car,32),mode=safe_(p.mode,42),device=safe_(p.device,12);
    var fps=bounded_(p.fps,360),sec=bounded_(p.playSec,86400),m=bounded_(p.distance,9500000);
    var sr=find_(s,1,sid),prior=sr?s.getRange(sr,1,1,14).getValues()[0]:null;
    var ack={ok:true,eventId:p.eventId,schema:SCHEMA};
    if(prior && prior[1]!==who)return json_({ok:false,error:'profile'});
    if(prior && prior[12]>=p.seq)return json_(ack);
    var pr=find_(players,1,who)||players.getLastRow()+1;
    var first=pr<=players.getLastRow()?players.getRange(pr,3).getValue():ts;
    var lookup='A'+pr;
    var totals=function(col,div){return '=ROUND(SUMIF(Sessions!B$2:B,'+lookup+',Sessions!'+col+'$2:'+col+')/'+div+',2)'};
    write_(players,pr,[who,n,first,ts,'=COUNTIF(Sessions!B$2:B,'+lookup+')',totals('I',3600),totals('J',1000),
      '=MAXIFS(Sessions!K$2:K,Sessions!B$2:B,'+lookup+')',car,device]);
    // Replayed requests repair partial writes. The session sequence commits last.
    if(type!=='heartbeat'){
      var err=type==='error',sh=ss.getSheetByName(err?'Errors':'Events');
      if(!find_(sh,err?10:13,p.eventId))sh.appendRow(err?
        [ts,n,safe_(p.message,120),'Game',car,mode,device,sid,who,p.eventId]:
        [ts,n,type,mode,car,device,'',sid,sec,fps,'',who,p.eventId,m]);
    }
    write_(s,sr||s.getLastRow()+1,[sid,who,n,prior?prior[3]:ts,ts,mode,car,device,
      Math.max(prior?prior[8]:0,sec),Math.max(prior?prior[9]:0,m),fps|| (prior?prior[10]:0),type,p.seq,(prior?prior[13]:0)+(type==='error'?1:0)]);
    SpreadsheetApp.flush();
    return json_(ack);
  } catch(error){
    console.error(String(error));
    return json_({ok:false,error:'check_setup'});
  } finally {if(lock.hasLock())lock.releaseLock()}
}
