import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import { AccessToken } from 'livekit-server-sdk';
const app=express();
app.use(cors({origin:(process.env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean)}));
app.use(express.json({limit:'32kb'}));
app.get('/health',(_req,res)=>res.json({ok:true,service:'Touchline AI LiveKit token service'}));
app.post('/api/token',async(req,res)=>{
 try{
  const {room,role,name,pin}=req.body||{};
  if(typeof room!=='string'||!/^[a-zA-Z0-9_-]{3,80}$/.test(room))return res.status(400).json({error:'Room name must be 3-80 letters, numbers, underscores or hyphens.'});
  if(!['publisher','viewer'].includes(role))return res.status(400).json({error:'Role must be publisher or viewer.'});
  if(role==='publisher'){
   const requiredPin=process.env.BROADCAST_PIN;
   if(!requiredPin)return res.status(503).json({error:'Broadcaster access PIN is not configured on the streaming server.'});
   if(typeof pin!=='string'||pin.length<4||pin!==requiredPin)return res.status(403).json({error:'Broadcaster PIN is incorrect.'});
  }
  const apiKey=process.env.LIVEKIT_API_KEY,apiSecret=process.env.LIVEKIT_API_SECRET,url=process.env.LIVEKIT_URL;
  if(!apiKey||!apiSecret||!url)return res.status(503).json({error:'LiveKit server is not configured. Add LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET.'});
  const identity=(role==='publisher'?'camera-':'viewer-')+crypto.randomUUID();
  const token=new AccessToken(apiKey,apiSecret,{identity,name:String(name||role).slice(0,80),ttl:'2h'});
  token.addGrant({roomJoin:true,room,canPublish:role==='publisher',canSubscribe:true,canPublishData:role==='publisher'});
  res.set('Cache-Control','no-store');
  res.json({url,token:await token.toJwt(),role,room});
 }catch(e){console.error(e);res.status(500).json({error:'Could not create room access token.'})}
});
const port=Number(process.env.PORT||3000);
app.listen(port,()=>console.log('Touchline AI LiveKit service listening on '+port));