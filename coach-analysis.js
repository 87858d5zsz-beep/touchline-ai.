(() => {
'use strict';
const $=id=>document.getElementById(id);
const STORE='touchline-ai-coach-v1', MATCH='touchline-ai-v5';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=()=>{try{return JSON.parse(localStorage.getItem(STORE)||'{"players":[],"notes":{}}')}catch{return {players:[],notes:{}}}};
const matches=()=>{try{return JSON.parse(localStorage.getItem(MATCH)||'[]')}catch{return []}};
const current=()=>{const a=matches();return a[0]||null};
const fmt=s=>String(s||'').replace(/^([12]H )?/,'');
const good=['Goal','Shot','Chance','Good press','Corner'];
const bad=['Turnover','Foul','Red card'];
const style=(el,cls,html)=>{el.className=cls;el.innerHTML=html;return el};
function mount(){
 const host=$('tab-analysis'); if(!host||$('coachIntel'))return;
 const section=document.createElement('section'); section.id='coachIntel'; section.innerHTML=`
 <div class="panel coach-panel">
  <div class="heading"><div><small>TOUCHLINE AI · TEAM INTELLIGENCE</small><h3>Team performance analysis</h3></div><span class="pill">COACHING</span></div>
  <p class="hint">Build a team report from tagged match events, your tactical observations and the selected formation. Findings are evidence-led coaching prompts, not claims that the camera has automatically understood every action.</p>
  <div class="coach-kpis" id="teamKpis"><div><b>—</b><small>Tagged events</small></div><div><b>—</b><small>Positive actions</small></div><div><b>—</b><small>Review points</small></div></div>
  <div class="fields"><label>Intended playing style<select id="playingStyle"><option>Possession-based</option><option>Direct / counter-attacking</option><option>High press</option><option>Mid-block</option><option>Low block</option><option>Balanced</option></select></label><label>Analysis focus<select id="analysisFocus"><option>Overall performance</option><option>In possession</option><option>Out of possession</option><option>Transitions</option><option>Pressing</option><option>Attacking play</option></select></label></div>
  <button class="btn primary fullbtn" id="generateTeam">Generate team coaching report</button>
  <div id="teamReport" class="coach-report"><p class="empty">Save a match and generate your first team report.</p></div>
 </div>
 <div class="panel coach-panel">
  <div class="heading"><div><small>PLAYER INTELLIGENCE</small><h3>Squad & individual development</h3></div><span class="pill" id="playerCount">0 players</span></div>
  <p class="hint">Add your squad, then link a player's name in the match event's “Player / detail” field when tagging an incident. Add coach observations to build an individual development report over time.</p>
  <div class="fields"><label>Player name<input id="newPlayerName" placeholder="e.g. Sam Jones"></label><label>Position<input id="newPlayerPosition" placeholder="e.g. Centre-back"></label><label>Shirt number<input id="newPlayerNumber" type="number" min="1" max="99" placeholder="e.g. 5"></label><label>Preferred foot<select id="newPlayerFoot"><option>Not set</option><option>Right</option><option>Left</option><option>Both</option></select></label></div>
  <button class="btn primary fullbtn" id="addPlayer">Add player to squad</button>
  <div id="squadList" class="squad-list"><p class="empty">Your player profiles will appear here.</p></div>
  <div class="divider-coach"></div>
  <div class="heading"><div><small>INDIVIDUAL REPORT</small><h3>Player performance review</h3></div></div>
  <label class="stacked">Select player<select id="playerSelect"><option value="">Choose a player</option></select></label>
  <label class="stacked">What the player does well<textarea id="playerStrengths" rows="3" placeholder="Examples: scans before receiving, protects the ball, communicates..."></textarea></label>
  <label class="stacked">Areas to improve<textarea id="playerImprovements" rows="3" placeholder="Specific behaviours to develop..."></textarea></label>
  <label class="stacked">Next development target<textarea id="playerTarget" rows="2" placeholder="One clear action for the next training block..."></textarea></label>
  <div class="two"><button class="btn primary" id="savePlayerReview">Save player review</button><button class="btn" id="generatePlayer">Generate player report</button></div>
  <div id="playerReport" class="coach-report"><p class="empty">Select a player to review their match contributions and development notes.</p></div>
 </div>
 <div class="panel coach-panel">
  <div class="heading"><div><small>VIDEO EVIDENCE</small><h3>Key moments & coaching clips</h3></div></div>
  <p class="hint">Jump to a tagged incident in the selected match video where the video is loaded. Match event timestamps remain available as coaching references.</p>
  <div id="evidenceList"><p class="empty">No tagged events found. Add events in Matchday first.</p></div>
  <button class="btn" id="exportCoachReport">Export full coaching report</button>
 </div>`;
 host.append(section);
 bind(); refresh();
}
function refresh(){
 const m=current(),events=m?.events||[],positive=events.filter(e=>good.includes(e.type)).length,review=events.filter(e=>bad.includes(e.type)).length;
 $('teamKpis').innerHTML=`<div><b>${events.length}</b><small>Tagged events</small></div><div><b>${positive}</b><small>Positive actions tagged</small></div><div><b>${review}</b><small>Review points tagged</small></div>`;
 renderPlayers();renderEvidence();
}
function renderPlayers(){
 const d=read(),list=$('squadList'),sel=$('playerSelect'),old=sel.value;
 $('playerCount').textContent=d.players.length+' players';
 list.replaceChildren();sel.innerHTML='<option value="">Choose a player</option>';
 d.players.forEach(p=>{
  const op=document.createElement('option');op.value=p.id;op.textContent=(p.number?'#'+p.number+' ':'')+p.name;sel.append(op);
  const card=document.createElement('div');card.className='player-card';
  const label=document.createElement('div');label.innerHTML='<strong>'+esc(p.name)+'</strong><small>'+esc([p.position,p.foot,p.number?'#'+p.number:''].filter(Boolean).join(' · '))+'</small>';
  const del=document.createElement('button');del.className='btn';del.textContent='Remove';del.onclick=()=>{if(confirm('Remove '+p.name+' from this squad?')){const x=read();x.players=x.players.filter(q=>q.id!==p.id);delete x.notes[p.id];localStorage.setItem(STORE,JSON.stringify(x));renderPlayers();refresh()}};
  card.append(label,del);list.append(card);
 });
 if(d.players.some(p=>p.id===old))sel.value=old;
}
function playerEventSummary(p,m){
 const es=(m?.events||[]).filter(e=>(e.detail||'').toLowerCase().includes(p.name.toLowerCase()));
 const counts={};es.forEach(e=>counts[e.type]=(counts[e.type]||0)+1);
 return {es,counts};
}
function bind(){
 $('addPlayer').onclick=()=>{
  const name=$('newPlayerName').value.trim();if(!name){alert('Enter a player name first.');return}
  const d=read();if(d.players.some(p=>p.name.toLowerCase()===name.toLowerCase())){alert('That player is already in the squad.');return}
  d.players.push({id:'p'+Date.now(),name,position:$('newPlayerPosition').value.trim(),number:$('newPlayerNumber').value,foot:$('newPlayerFoot').value});
  localStorage.setItem(STORE,JSON.stringify(d));['newPlayerName','newPlayerPosition','newPlayerNumber'].forEach(id=>$(id).value='');renderPlayers();
 };
 $('playerSelect').onchange=()=>loadPlayerReview();
 $('savePlayerReview').onclick=()=>{const id=$('playerSelect').value;if(!id){alert('Choose a player first.');return}const d=read();d.notes[id]={strengths:$('playerStrengths').value,improvements:$('playerImprovements').value,target:$('playerTarget').value,updatedAt:new Date().toISOString()};localStorage.setItem(STORE,JSON.stringify(d));$('playerReport').innerHTML='<p class="hint">Player development notes saved on this device.</p>'};
 $('generateTeam').onclick=teamReport;
 $('generatePlayer').onclick=playerReport;
 $('exportCoachReport').onclick=exportReport;
}
function loadPlayerReview(){const id=$('playerSelect').value,d=read(),n=d.notes[id]||{};$('playerStrengths').value=n.strengths||'';$('playerImprovements').value=n.improvements||'';$('playerTarget').value=n.target||'';if(id)playerReport()}
function teamReport(){
 $('saveMatch')?.click();
 const m=current(),events=m?.events||[],home=m?.homeTeam||'Home team',away=m?.awayTeam||'Opposition',formation=$('formation')?.value||m?.formation||'Not recorded',styleName=$('playingStyle').value,focus=$('analysisFocus').value;
 const counts={};events.forEach(e=>counts[e.type]=(counts[e.type]||0)+1);
 const positives=events.filter(e=>good.includes(e.type)),risks=events.filter(e=>bad.includes(e.type));
 const inPoss=$('inPossession')?.value||m?.inPossession||'',outPoss=$('outPossession')?.value||m?.outPossession||'',prior=$('trainingPriorities')?.value||m?.trainingPriorities||'';
 const bullets=[];
 if(positives.length)bullets.push('Positive behaviours tagged: '+positives.map(e=>e.type+' ('+fmt(e.time)+')').join(', ')+'. These are moments to review and reinforce.');
 if(risks.length)bullets.push('Review moments tagged: '+risks.map(e=>e.type+' ('+fmt(e.time)+')').join(', ')+'. Review the video context before deciding the cause or assigning responsibility.');
 if(!positives.length)bullets.push('No positive match actions have been tagged yet. Add examples of successful build-up, pressing, chance creation and defending to strengthen the evidence.');
 if(!risks.length)bullets.push('No review incidents have been tagged yet. Consider tagging turnovers, fouls, missed pressure and defensive transition moments where relevant.');
 const report={match:home+' vs '+away,score:(m?.homeScore??'—')+'-'+(m?.awayScore??'—'),formation,styleName,focus,counts,bullets,inPoss,outPoss,prior,events};
 $('teamReport').innerHTML=`<h4>${esc(home)} ${esc(report.score)} ${esc(away)}</h4><p class="hint">Shape: ${esc(formation)} · Approach: ${esc(styleName)} · Focus: ${esc(focus)}</p><h4>What went well / positive evidence</h4><p>${esc(positives.length?positives.map(e=>e.type+' at '+fmt(e.time)).join(' · '):'No positive actions tagged yet.')}</p><h4>Areas to review</h4><p>${esc(risks.length?risks.map(e=>e.type+' at '+fmt(e.time)).join(' · '):'No review incidents tagged yet.')}</p><h4>Coach observations – in possession</h4><p>${esc(inPoss||'No coach observation entered.')}</p><h4>Coach observations – out of possession</h4><p>${esc(outPoss||'No coach observation entered.')}</p><h4>Training priorities</h4><p>${esc(prior||'Add a training priority in the coaching notes above.')}</p><h4>Event breakdown</h4><p>${esc(Object.entries(counts).map(([k,v])=>k+': '+v).join(' · ')||'No events tagged.')}</p><p class="hint">This report uses recorded tags and coach-entered notes. It does not infer possession percentages, passing accuracy, player speed, tactical shape or causation from video.</p>`;
}
function playerReport(){
 $('saveMatch')?.click();
 const id=$('playerSelect').value;if(!id){$('playerReport').innerHTML='<p class="empty">Choose a player first.</p>';return}
 const d=read(),p=d.players.find(x=>x.id===id);if(!p)return;const m=current(),s=playerEventSummary(p,m),n=d.notes[id]||{};
 const pos=s.es.filter(e=>good.includes(e.type)),neg=s.es.filter(e=>bad.includes(e.type));
 $('playerReport').innerHTML=`<h4>${esc(p.name)} · ${esc(p.position||'Position not set')}</h4><div class="coach-kpis"><div><b>${s.es.length}</b><small>Linked events</small></div><div><b>${pos.length}</b><small>Positive tags</small></div><div><b>${neg.length}</b><small>Review tags</small></div></div><h4>Match contributions tagged</h4><p>${esc(Object.entries(s.counts).map(([k,v])=>k+': '+v).join(' · ')||'No events linked. Add the player name to the Player / detail field when tagging match incidents.')}</p><h4>Strengths identified by coach</h4><p>${esc(n.strengths||'Not recorded yet.')}</p><h4>Development areas</h4><p>${esc(n.improvements||'Not recorded yet.')}</p><h4>Next development target</h4><p>${esc(n.target||'Not set yet.')}</p><h4>Video evidence</h4><p>${esc(s.es.map(e=>e.type+' · '+fmt(e.time)).join(' / ')||'No linked video moments yet.')}</p><p class="hint">Tagged events are not a complete performance score. Coaches should verify context and consider the player's role before drawing conclusions.</p>`;
}
function renderEvidence(){
 const box=$('evidenceList'),m=current(),es=m?.events||[];box.replaceChildren();if(!es.length){box.innerHTML='<p class="empty">No tagged events found. Add events in Matchday first.</p>';return}
 es.forEach((e,i)=>{const row=document.createElement('div');row.className='eventrow';const time=document.createElement('b');time.textContent=e.time;const body=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('small'),jump=document.createElement('button');title.textContent=e.type;detail.textContent=[e.team,e.detail].filter(Boolean).join(' · ');jump.className='btn';jump.textContent='Find video moment';jump.onclick=()=>{const v=$('analysisPreview');if(v?.src){const mm=fmt(e.time).match(/(\d+):(\d+)/);if(mm){v.currentTime=Number(mm[1])*60+Number(mm[2]);v.play().catch(()=>{});v.scrollIntoView({behavior:'smooth',block:'center'})}}else alert('Choose the match video in the AI analysis section first. The event time is '+e.time+'.')};body.append(title,detail,jump);row.append(time,body);box.append(row)});
}
function exportReport(){
 const m=current(),d=read(),html=`<!doctype html><html><head><meta charset="utf-8"><title>Touchline AI Coaching Report</title><style>body{font:15px Arial;max-width:850px;margin:40px auto;color:#182230;line-height:1.5}h1,h2{color:#174f8d}section{border-bottom:1px solid #ddd;padding:12px 0}.muted{color:#666;font-size:12px}</style></head><body><h1>Touchline AI · Coaching report</h1><p class="muted">Generated ${new Date().toLocaleString()}</p><h2>Team review</h2><p>${esc(m?.homeTeam||'Home')} ${m?.homeScore??0} – ${m?.awayScore??0} ${esc(m?.awayTeam||'Away')}</p><p>Formation: ${esc(m?.formation||$('formation')?.value||'Not set')}</p><p><b>In possession:</b> ${esc(m?.inPossession||$('inPossession')?.value||'Not recorded')}</p><p><b>Out of possession:</b> ${esc(m?.outPossession||$('outPossession')?.value||'Not recorded')}</p><p><b>Training priorities:</b> ${esc(m?.trainingPriorities||$('trainingPriorities')?.value||'Not recorded')}</p><h2>Match events</h2><ul>${(m?.events||[]).map(e=>'<li>'+esc(e.time)+' · '+esc(e.type)+' · '+esc(e.team)+' · '+esc(e.detail)+'</li>').join('')}</ul><h2>Player development</h2>${d.players.map(p=>{const n=d.notes[p.id]||{};return '<section><h3>'+esc(p.name)+' · '+esc(p.position)+'</h3><p><b>Strengths:</b> '+esc(n.strengths||'Not recorded')+'</p><p><b>Development:</b> '+esc(n.improvements||'Not recorded')+'</p><p><b>Next target:</b> '+esc(n.target||'Not set')+'</p></section>'}).join('')}<p class="muted">This report is based on coach-entered notes and tagged incidents. Validate video context before making performance decisions.</p></body></html>`;
 const blob=new Blob([html],{type:'text/html'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='touchline-ai-coaching-report.html';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
