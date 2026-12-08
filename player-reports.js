(()=>{'use strict';
const $=id=>document.getElementById(id),REPORTS='touchline-ai-player-reports-v1',SQUAD='touchline-ai-squad-v1',MATCHES='touchline-ai-v5';
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch{return d}},save=x=>localStorage.setItem(REPORTS,JSON.stringify(x));
let reports=read(REPORTS,[]);
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function init(){
 const host=document.querySelector('#tab-analysis .panel:nth-child(2)');if(!host)return;
 const panel=document.createElement('div');panel.className='panel player-review';
 panel.innerHTML='<div class="heading"><div><small>PLAYER DEVELOPMENT</small><h3>Individual player reports</h3></div><span class="pill" id="playerReportCount">0 reports</span></div><p class="hint">Select a registered player, review their tagged match moments and record coaching observations. Video AI detects people in frames but does not yet identify individual players automatically.</p><label class="stacked">Player<select id="reportPlayer"><option value="">Select a squad player</option></select></label><div class="divider-coach"></div><h4>Tagged match moments</h4><div id="playerTaggedEvents" class="squad-list"><p class="empty">Choose a player to see their tagged match events.</p></div><label class="stacked">Match / opposition<input id="reportMatch" placeholder="e.g. Croesyceilog v Blaenavon"></label><div class="fields"><label>Performance rating<select id="reportRating"><option value="">Not rated</option><option>1 - Needs work</option><option>2 - Developing</option><option>3 - Solid</option><option>4 - Very good</option><option>5 - Excellent</option></select></label><label>Position played<input id="reportPosition" placeholder="e.g. Right winger"></label></div><label class="stacked">What did the player do well?<textarea id="reportGood" rows="3" placeholder="Positive actions, decisions, technical qualities..."></textarea></label><label class="stacked">Areas to improve<textarea id="reportImprove" rows="3" placeholder="Positioning, scanning, decision-making, execution..."></textarea></label><label class="stacked">Next development action<textarea id="reportNext" rows="3" placeholder="Specific coaching point or training target..."></textarea></label><div class="two"><button class="btn primary" id="savePlayerReport">Save player report</button><button class="btn" id="exportPlayerReports">Export reports</button></div><div class="divider-coach"></div><h4>Previous player reports</h4><div id="playerReportList" class="squad-list"></div>';
 host.after(panel);$('savePlayerReport').onclick=saveReport;$('exportPlayerReports').onclick=()=>download(JSON.stringify({app:'Touchline AI player reports',reports},null,2),'touchline-player-reports.json');
 $('reportPlayer').onchange=()=>{loadLatest();renderTaggedEvents()};render();
}
function render(){
 const players=read(SQUAD,[]),sel=$('reportPlayer'),old=sel.value;
 sel.innerHTML='<option value="">Select a squad player</option>'+players.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.number?'#'+p.number+' ':'')+esc(p.name)+'</option>').join('');
 if(players.some(p=>p.id===old))sel.value=old;
 $('playerReportCount').textContent=reports.length+' reports';renderReportList();renderTaggedEvents();
}
function renderTaggedEvents(){
 const id=$('reportPlayer').value,box=$('playerTaggedEvents');box.replaceChildren();
 if(!id){box.innerHTML='<p class="empty">Choose a player to see their tagged match events.</p>';return}
 const matches=read(MATCHES,[]),rows=[];
 matches.forEach(m=>(m.events||[]).filter(e=>e.playerId===id).forEach(e=>rows.push({match:[m.homeTeam||'Home',m.awayTeam||'Away'].join(' v '),date:m.matchDate||'',time:e.time||'',type:e.type||'Event',detail:e.detail||''})));
 if(!rows.length){box.innerHTML='<p class="empty">No saved match events tagged to this player yet. Tag them from Matchday while reviewing or filming a game, then save the match.</p>';return}
 rows.slice().reverse().forEach(e=>{const row=document.createElement('div');row.className='player-card';const info=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('small');title.textContent=e.type+' · '+e.time;meta.textContent=[e.match,e.date,e.detail].filter(Boolean).join(' · ');info.append(title,meta);row.append(info);box.append(row)});
}
function loadLatest(){const id=$('reportPlayer').value,latest=reports.filter(r=>r.playerId===id).sort((a,b)=>b.savedAt.localeCompare(a.savedAt))[0];if(!latest)return;$('reportPosition').value=latest.position||'';$('reportGood').value=latest.good||'';$('reportImprove').value=latest.improve||'';$('reportNext').value=latest.next||'';$('reportRating').value=latest.rating||'';$('reportMatch').value=latest.match||''}
function renderReportList(){
 const players=read(SQUAD,[]),box=$('playerReportList');box.replaceChildren();
 if(!reports.length){box.innerHTML='<p class="empty">No individual reports saved yet.</p>';return}
 reports.slice().sort((a,b)=>b.savedAt.localeCompare(a.savedAt)).forEach(r=>{const p=players.find(x=>x.id===r.playerId),row=document.createElement('div');row.className='player-card';const info=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('small');title.textContent=(p?.name||r.playerName||'Player')+' · '+(r.match||'Match report');meta.textContent=[r.date,r.position,r.rating].filter(Boolean).join(' · ');info.append(title,meta);const btn=document.createElement('button');btn.className='btn';btn.textContent='View';btn.onclick=()=>{$('reportPlayer').value=r.playerId;$('reportMatch').value=r.match||'';$('reportPosition').value=r.position||'';$('reportRating').value=r.rating||'';$('reportGood').value=r.good||'';$('reportImprove').value=r.improve||'';$('reportNext').value=r.next||'';renderTaggedEvents();panelScroll()};row.append(info,btn);box.append(row)});
}
function saveReport(){
 const id=$('reportPlayer').value;if(!id){alert('Select a player from your squad first.');return}
 const p=read(SQUAD,[]).find(x=>x.id===id);
 reports.unshift({id:'r'+Date.now(),playerId:id,playerName:p?.name||'Player',match:$('reportMatch').value.trim(),date:new Date().toISOString().slice(0,10),position:$('reportPosition').value.trim(),rating:$('reportRating').value,good:$('reportGood').value.trim(),improve:$('reportImprove').value.trim(),next:$('reportNext').value.trim(),savedAt:new Date().toISOString()});
 save(reports);render();alert('Player report saved on this device.');
}
function panelScroll(){document.querySelector('.player-review').scrollIntoView({behavior:'smooth',block:'start'})}
function download(s,n){const u=URL.createObjectURL(new Blob([s],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=n;a.click();URL.revokeObjectURL(u)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();