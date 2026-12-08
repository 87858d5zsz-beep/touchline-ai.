(()=>{'use strict';
const $=id=>document.getElementById(id), SQUAD='touchline-ai-squad-v1', MAPS='touchline-ai-track-maps-v1';
let model=null,busy=false,tracks=[],videoKey='',samples=[],canvas=null,ctx=null;
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch{return d}};
const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function ui(){
 const panel=document.querySelector('#tab-analysis .panel');
 if(!panel||$('playerTrackingPanel'))return;
 const p=document.createElement('div');p.className='panel';p.id='playerTrackingPanel';
 p.innerHTML='<div class="heading"><div><small>AI PLAYER IDENTIFICATION</small><h3>Track and identify squad players</h3></div><span class="pill">BETA</span></div><p class="hint">Detects people, follows them between sampled frames and gives each continuous track an ID. You then match each track to a player in your squad. This is assisted identification, not facial recognition: shirt numbers and kit colours are not yet read reliably by the model.</p><div class="two"><button class="btn primary" id="trackPlayersBtn">Detect &amp; track players</button><button class="btn" id="exportTracksBtn" disabled>Export tracking report</button></div><div id="trackProgress" class="progress" hidden><div id="trackProgressBar"></div></div><p id="trackStatus" class="hint" role="status">Choose a video above, then run player tracking. Best results: elevated, wide-angle footage with players clearly separated.</p><div class="track-stage"><canvas id="trackCanvas" width="640" height="360"></canvas></div><div class="track-summary" id="trackSummary"></div><div id="trackRoster" class="track-roster"></div>';
 panel.after(p);
 canvas=$('trackCanvas');ctx=canvas.getContext('2d');
 $('trackPlayersBtn').onclick=run;$('exportTracksBtn').onclick=exportReport;
 const originalClear=$('clearAI').onclick;
 $('clearAI').onclick=()=>{if(originalClear)originalClear();tracks=[];samples=[];$('trackSummary').replaceChildren();$('trackRoster').replaceChildren();$('exportTracksBtn').disabled=true;ctx.clearRect(0,0,canvas.width,canvas.height);$('trackStatus').textContent='Tracking results cleared.'};
 $('analysisVideo').addEventListener('change',()=>{tracks=[];samples=[];$('trackSummary').replaceChildren();$('trackRoster').replaceChildren();$('exportTracksBtn').disabled=true;ctx.clearRect(0,0,canvas.width,canvas.height);$('trackStatus').textContent='Video loaded. Run player tracking to identify continuous tracks.'});
}
function loadScript(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.async=true;s.onload=resolve;s.onerror=()=>reject(Error('Could not load the AI model. Check your internet connection.'));document.head.append(s)})}
async function getModel(){
 if(model)return model;
 $('trackStatus').textContent='Loading person-detection AI model. First load needs an internet connection...';
 if(!window.tf)await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
 if(!window.cocoSsd)await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
 model=await window.cocoSsd.load({base:'mobilenet_v2'});return model;
}
function iou(a,b){const x1=Math.max(a.box[0],b.box[0]),y1=Math.max(a.box[1],b.box[1]),x2=Math.min(a.box[0]+a.box[2],b.box[0]+b.box[2]),y2=Math.min(a.box[1]+a.box[3],b.box[1]+b.box[3]);const inter=Math.max(0,x2-x1)*Math.max(0,y2-y1),aa=a.box[2]*a.box[3],bb=b.box[2]*b.box[3];return inter/Math.max(1,aa+bb-inter)}
function centerDist(a,b,w,h){const ax=(a.box[0]+a.box[2]/2)/w,ay=(a.box[1]+a.box[3]/2)/h,bx=(b.box[0]+b.box[2]/2)/w,by=(b.box[1]+b.box[3]/2)/h;return Math.hypot(ax-bx,ay-by)}
function matchTracks(dets,time,w,h){
 const active=tracks.filter(t=>time-t.lastTime<=2.6),pairs=[];
 active.forEach(t=>dets.forEach((d,i)=>{const overlap=iou(t,d),dist=centerDist(t,d,w,h);if(overlap>.03||dist<.13)pairs.push({t,i,score:overlap*1.5-dist})}));
 pairs.sort((a,b)=>b.score-a.score);const usedT=new Set(),usedD=new Set();
 for(const q of pairs){if(usedT.has(q.t.id)||usedD.has(q.i))continue;const d=dets[q.i],t=q.t;t.box=d.box;t.lastTime=time;t.frames++;t.confTotal+=d.score;t.path.push({time,x:(d.box[0]+d.box[2]/2)/w,y:(d.box[1]+d.box[3])/h});usedT.add(t.id);usedD.add(q.i)}
 dets.forEach((d,i)=>{if(usedD.has(i))return;const id='P'+String(tracks.length+1).padStart(2,'0');tracks.push({id,box:d.box,firstTime:time,lastTime:time,frames:1,confTotal:d.score,path:[{time,x:(d.box[0]+d.box[2]/2)/w,y:(d.box[1]+d.box[3])/h}]})});
}
function drawFrame(video,dets,time,w,h){
 canvas.width=w;canvas.height=h;ctx.drawImage(video,0,0,w,h);
 const byId=new Map();tracks.forEach(t=>byId.set(t.id,t));
 tracks.filter(t=>time-t.lastTime<.05).forEach(t=>{const [x,y,bw,bh]=t.box;ctx.lineWidth=Math.max(2,w/320);ctx.strokeStyle='#35e08a';ctx.strokeRect(x,y,bw,bh);ctx.fillStyle='#062719dd';ctx.fillRect(x,y-25,Math.max(54,ctx.measureText(t.id).width+18),24);ctx.fillStyle='#fff';ctx.font='bold 16px Arial';ctx.fillText(t.id,x+6,y-7)});
}
async function seek(v,t){await new Promise((resolve,reject)=>{const done=()=>{v.removeEventListener('seeked',done);resolve()};v.addEventListener('seeked',done,{once:true});v.currentTime=t;setTimeout(()=>{v.removeEventListener('seeked',done);resolve()},2500)})}
async function run(){
 if(busy)return;const v=$('analysisPreview'),file=$('analysisVideo').files?.[0];if(!file||!v.src){$('trackStatus').textContent='Choose a match video first.';return}
 busy=true;$('trackPlayersBtn').disabled=true;$('exportTracksBtn').disabled=true;$('trackProgress').hidden=false;$('trackProgressBar').style.width='0%';tracks=[];samples=[];
 try{
  const detector=await getModel();await new Promise((resolve,reject)=>{if(v.readyState>=2&&Number.isFinite(v.duration))resolve();else{v.addEventListener('loadedmetadata',resolve,{once:true});v.addEventListener('error',()=>reject(Error('The video could not be read.')),{once:true})}});
  const duration=Math.min(v.duration||0,90);if(!duration)throw Error('No playable video duration found.');
  const ratio=Math.min(640/(v.videoWidth||640),360/(v.videoHeight||360)),w=Math.max(320,Math.round((v.videoWidth||640)*ratio)),h=Math.max(180,Math.round((v.videoHeight||360)*ratio));
  const work=document.createElement('canvas');work.width=w;work.height=h;const c=work.getContext('2d');
  const step=1,frames=Math.ceil(duration/step);videoKey=[file.name,file.size,file.lastModified].join('|');
  for(let i=0;i<frames;i++){
   const t=Math.min(i*step,Math.max(0,duration-.08));await seek(v,t);c.drawImage(v,0,0,w,h);
   const predictions=await detector.detect(work),dets=predictions.filter(x=>x.class==='person'&&x.score>=.38).map(x=>({box:x.bbox,score:x.score}));
   matchTracks(dets,t,w,h);samples.push({time:t,count:dets.length});drawFrame(v,dets,t,w,h);
   $('trackProgressBar').style.width=Math.round((i+1)/frames*100)+'%';$('trackStatus').textContent='Tracking players: frame '+(i+1)+' of '+frames+' · '+Math.round(t)+'s';
   if(i%4===0)await new Promise(r=>setTimeout(r,0));
  }
  renderResults();$('exportTracksBtn').disabled=false;$('trackStatus').textContent='Tracking complete. '+tracks.length+' continuous tracks found. Assign each track to a squad player below; verify IDs against shirt numbers and match context.';
 }catch(e){$('trackStatus').textContent='Tracking could not complete: '+e.message}
 finally{busy=false;$('trackPlayersBtn').disabled=false}
}
function renderResults(){
 const summary=$('trackSummary'),roster=$('trackRoster'),squad=read(SQUAD,[]),saved=read(MAPS,{}),mapped=saved[videoKey]||{};
 summary.innerHTML='<div><b>'+tracks.length+'</b><small>Tracks detected</small></div><div><b>'+samples.length+'</b><small>Frames sampled</small></div><div><b>'+tracks.reduce((n,t)=>n+t.frames,0)+'</b><small>Player observations</small></div>';
 roster.replaceChildren();
 if(!tracks.length){roster.innerHTML='<p class="empty">No players detected. Try a clearer or closer video.</p>';return}
 tracks.forEach(t=>{
  const card=document.createElement('div');card.className='track-card';
  const duration=Math.max(0,t.lastTime-t.firstTime),avg=Math.round(t.confTotal/t.frames*100);
  const top=document.createElement('div');top.className='track-card-head';top.innerHTML='<strong>'+t.id+'</strong><small>'+t.frames+' frames · '+t.firstTime.toFixed(0)+'s–'+t.lastTime.toFixed(0)+'s · '+avg+'% avg confidence</small>';
  const label=document.createElement('label');label.textContent='Match this track to a squad player';
  const select=document.createElement('select');select.innerHTML='<option value="">Unassigned — identify manually</option>'+squad.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.number?'#'+p.number+' ':'')+esc(p.name)+'</option>').join('');select.value=mapped[t.id]||'';
  select.onchange=()=>{const all=read(MAPS,{});all[videoKey]=all[videoKey]||{};if(select.value)all[videoKey][t.id]=select.value;else delete all[videoKey][t.id];save(MAPS,all);$('trackStatus').textContent=t.id+' assignment saved on this device.'};
  const zone=document.createElement('small');const pts=t.path;const mx=pts.reduce((a,p)=>a+p.x,0)/pts.length,my=pts.reduce((a,p)=>a+p.y,0)/pts.length;zone.textContent='Average image position: '+(mx<.33?'left':mx>.66?'right':'central')+' third · '+(my<.33?'far':my>.66?'near':'middle')+' area';
  card.append(top,label,select,zone);roster.append(card);
 });
}
function exportReport(){
 const squad=read(SQUAD,[]),mapped=read(MAPS,{})[videoKey]||{};
 const result={app:'Touchline AI',type:'player tracking report',video:videoKey,generatedAt:new Date().toISOString(),method:'COCO-SSD person detection + short-gap bounding-box association; player identity assignments are coach-confirmed',sampleIntervalSeconds:1,tracks:tracks.map(t=>{const player=squad.find(p=>p.id===mapped[t.id]);return {...t,averageConfidence:Math.round(t.confTotal/t.frames*100),assignedPlayer:player?{id:player.id,name:player.name,shirtNumber:player.number||''}:null}}),samples};
 const blob=new Blob([JSON.stringify(result,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='touchline-player-tracking.json';a.click();URL.revokeObjectURL(url);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ui);else ui();
})();