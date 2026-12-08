import { Room, RoomEvent, createLocalVideoTrack } from 'https://esm.sh/livekit-client@2.15.6';
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
let room=null,localTrack=null,mediaRecorder=null,recordChunks=[],recordUrl=null,viewerLink='';
const isViewer=params.has('watch');
if(params.get('api')){localStorage.setItem('touchline-live-api',params.get('api'));}
const roomFromUrl=params.get('watch');
const apiInput=$('liveApiUrl'),roomInput=$('liveRoom');
if(apiInput)apiInput.value=localStorage.getItem('touchline-live-api')||'';
if(roomInput)roomInput.value=localStorage.getItem('touchline-live-room')||'';
function status(s){$('liveState').textContent=s}
function apiBase(){let v=apiInput.value.trim().replace(/\/+$/,'');if(!v)throw new Error('Enter your deployed streaming backend URL first.');localStorage.setItem('touchline-live-api',v);return v}
async function getToken(roomName,role,name){let base=apiBase();let pin=$('livePin')?.value||'';let r=await fetch(base+'/api/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:roomName,role,name,pin})});let data=await r.json();if(!r.ok)throw new Error(data.error||'Token request failed');return data}
function setHint(s){$('liveHint').textContent=s}
function startLocalRecording(track){
 const ms=new MediaStream([track.mediaStreamTrack]);
 const mime=['video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||'';
 mediaRecorder=new MediaRecorder(ms,mime?{mimeType:mime}:undefined);recordChunks=[];
 mediaRecorder.ondataavailable=e=>{if(e.data?.size)recordChunks.push(e.data)};
 mediaRecorder.onstop=()=>{
  const type=mediaRecorder.mimeType||recordChunks[0]?.type||'video/webm';
  const blob=new Blob(recordChunks,{type});
  if(recordUrl)URL.revokeObjectURL(recordUrl);recordUrl=URL.createObjectURL(blob);
  const ext=type.includes('mp4')?'mp4':'webm',a=document.createElement('a');
  a.href=recordUrl;a.download='Touchline-Live-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+ext;
  a.className='download-link';a.textContent='Save broadcast recording ('+(blob.size/1048576).toFixed(1)+' MB)';
  const box=$('liveRecordStatus');box.replaceChildren();box.append(a);
 };
 mediaRecorder.start(1000);$('liveRecordStatus').textContent='Local recording: recording alongside the live stream';
}
async function broadcaster(){
 const roomName=(roomInput.value.trim()||$('homeTeam')?.value+'-v-'+$('awayTeam')?.value||'touchline-live').toLowerCase().replace(/[^a-z0-9-]+/g,'-');
 localStorage.setItem('touchline-live-room',roomName);
 const creds=await getToken(roomName,'publisher',$('liveName').value.trim()||'Touchline camera');
 room=new Room({adaptiveStream:true,dynacast:true});
 await room.connect(creds.url,creds.token);
 localTrack=await createLocalVideoTrack({facingMode:'environment',resolution:{width:1280,height:720,frameRate:24}});
 await room.localParticipant.publishTrack(localTrack);
 localTrack.attach($('livePreview'));$('livePlaceholder').hidden=true;
 startLocalRecording(localTrack);
 viewerLink=location.origin+location.pathname+'?watch='+encodeURIComponent(roomName)+'&api='+encodeURIComponent(apiBase());
 $('copyViewerLink').disabled=false;$('openViewer').disabled=false;$('endLive').disabled=false;$('goLive').disabled=true;
 status('LIVE');setHint('Broadcast is live. Share the private viewer link with coaches. Keep this page open and prevent the device from sleeping.');
}
async function viewer(){
 const viewerRoom=roomFromUrl;
 $('liveBroadcast').querySelector('h3').textContent='Watch live match';
 $('liveBroadcast').querySelector('.hint').textContent='You are joining as a viewer. Camera and microphone are not published.';
 $('liveBroadcast').querySelectorAll('.stacked,.fields,.two').forEach(e=>e.hidden=true);
 $('goLive').hidden=true;$('endLive').hidden=true;
 const api=params.get('api')||localStorage.getItem('touchline-live-api');
 if(!api){setHint('The viewer link is missing its streaming service address. Ask the broadcaster to create a fresh link.');return}
 apiInput.value=api;localStorage.setItem('touchline-live-api',api);
 const creds=await getToken(viewerRoom,'viewer','Viewer-'+Math.random().toString(36).slice(2,7));
 room=new Room({adaptiveStream:true,dynacast:true});
 room.on(RoomEvent.TrackSubscribed,(track)=>{if(track.kind==='video'){let el=track.attach();el.autoplay=true;el.playsInline=true;el.controls=true;$('livePreview').replaceWith(el);el.id='livePreview';$('livePlaceholder').hidden=true;status('WATCHING LIVE')}});
 room.on(RoomEvent.TrackUnsubscribed,(track)=>track.detach());
 room.on(RoomEvent.Disconnected,()=>status('Disconnected'));
 await room.connect(creds.url,creds.token);status('Connected · waiting for camera');setHint('Connected to the match room. Video will appear when the broadcaster publishes.');
}
async function endBroadcast(){
 if(mediaRecorder&&mediaRecorder.state!=='inactive')mediaRecorder.stop();
 if(localTrack){localTrack.stop();localTrack.detach();localTrack=null}
 if(room){await room.disconnect();room=null}
 $('livePreview').srcObject=null;$('livePlaceholder').hidden=false;$('endLive').disabled=true;$('goLive').disabled=false;
 status('Ended');setHint('Broadcast ended. Save the local recording using the link below when it finishes processing.');
 $('liveRecordStatus').textContent='Local recording stopped. Your download will appear here.';
}
$('goLive').onclick=()=>broadcaster().catch(e=>{status('Error');setHint(e.message);$('goLive').disabled=false});
$('endLive').onclick=()=>endBroadcast().catch(e=>setHint(e.message));
$('copyViewerLink').onclick=async()=>{try{await navigator.clipboard.writeText(viewerLink);setHint('Private viewer link copied. Send it to your coaches.')}catch(e){setHint(viewerLink)}};
$('openViewer').onclick=()=>window.open(viewerLink,'_blank','noopener');
if(isViewer){document.body.classList.add('viewer-mode');const st=document.createElement('style');st.textContent='.viewer-mode .top,.viewer-mode .hero,.viewer-mode .tabs,.viewer-mode main>section:not(#tab-match),.viewer-mode #tab-match,.viewer-mode footer{display:none!important}.viewer-mode #liveBroadcast{display:block!important}.viewer-mode #liveBroadcast .stacked,.viewer-mode #liveBroadcast .fields,.viewer-mode #liveBroadcast .two{display:none!important}.viewer-mode #liveBroadcast .camera{aspect-ratio:16/9}';document.head.append(st);viewer().catch(e=>{status('Viewer error');setHint(e.message)})}
window.addEventListener('beforeunload',()=>{if(room)room.disconnect();if(localTrack)localTrack.stop()});
