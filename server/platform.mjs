import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

export function registerPlatformRoutes(app) {
  const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key){console.warn('Supabase platform API disabled: missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');return}
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const auth=async(req,res,next)=>{
    try{
      const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
      if(!token)return res.status(401).json({error:'Sign in required.'});
      const {data,error}=await db.auth.getUser(token);
      if(error||!data.user)return res.status(401).json({error:'Session is invalid or expired.'});
      req.user=data.user;next();
    }catch(e){console.error(e);res.status(500).json({error:'Could not verify session.'})}
  };
  const member=async(req,res,next)=>{
    const teamId=req.params.teamId;
    const {data,error}=await db.from('team_members').select('role').eq('team_id',teamId).eq('user_id',req.user.id).maybeSingle();
    if(error)return res.status(500).json({error:'Could not check team access.'});
    if(!data)return res.status(403).json({error:'You are not a member of this team.'});
    req.teamRole=data.role;next();
  };
  const clean=(v,max=160)=>typeof v==='string'?v.trim().slice(0,max):'';
  app.get('/api/platform/health',(_q,r)=>r.json({ok:true,platformApi:true,storageConfigured:!!process.env.SUPABASE_URL}));
  app.get('/api/teams',auth,async(req,res)=>{
    const {data,error}=await db.from('team_members').select('role,teams(id,name,club_name,created_at)').eq('user_id',req.user.id);
    if(error)return res.status(500).json({error:'Could not load teams.'});
    res.json({teams:(data||[]).map(x=>({...x.teams,role:x.role}))});
  });
  app.post('/api/teams',auth,async(req,res)=>{
    const name=clean(req.body?.name,100),club=clean(req.body?.club_name,120);
    if(!name)return res.status(400).json({error:'Team name is required.'});
    const {data:team,error}=await db.from('teams').insert({name,club_name:club||null,created_by:req.user.id}).select().single();
    if(error)return res.status(500).json({error:'Could not create team.'});
    const {error:memberError}=await db.from('team_members').insert({team_id:team.id,user_id:req.user.id,role:'owner'});
    if(memberError){await db.from('teams').delete().eq('id',team.id);return res.status(500).json({error:'Could not create team membership.'})}
    res.status(201).json({team});
  });
  app.get('/api/teams/:teamId/players',auth,member,async(req,res)=>{
    const {data,error}=await db.from('players').select('*').eq('team_id',req.params.teamId).order('shirt_number');
    if(error)return res.status(500).json({error:'Could not load players.'});
    res.json({players:data});
  });
  app.post('/api/teams/:teamId/players',auth,member,async(req,res)=>{
    const name=clean(req.body?.name,100),position=clean(req.body?.position,40),foot=clean(req.body?.preferred_foot,12);
    const number=Number(req.body?.shirt_number);
    if(!name)return res.status(400).json({error:'Player name is required.'});
    if(req.body?.shirt_number!==undefined&&req.body.shirt_number!==null&&req.body.shirt_number!==''&&(!Number.isInteger(number)||number<1||number>99))return res.status(400).json({error:'Shirt number must be between 1 and 99.'});
    const {data,error}=await db.from('players').insert({team_id:req.params.teamId,name,position:position||null,shirt_number:Number.isInteger(number)&&number>=1&&number<=99?number:null,preferred_foot:['left','right','both'].includes(foot.toLowerCase())?foot.toLowerCase():null,availability:'available'}).select().single();
    if(error)return res.status(500).json({error:'Could not save player. Check whether that shirt number is already in use.'});
    res.status(201).json({player:data});
  });
  app.patch('/api/players/:playerId',auth,async(req,res)=>{
    const {data:player,error:lookupError}=await db.from('players').select('id,team_id').eq('id',req.params.playerId).maybeSingle();
    if(lookupError||!player)return res.status(404).json({error:'Player not found.'});
    const {data:access}=await db.from('team_members').select('role').eq('team_id',player.team_id).eq('user_id',req.user.id).maybeSingle();
    if(!access)return res.status(403).json({error:'You are not a member of this team.'});
    const patch={};if(typeof req.body?.name==='string')patch.name=clean(req.body.name,100);if(typeof req.body?.position==='string')patch.position=clean(req.body.position,40)||null;if(['available','unavailable','injured'].includes(req.body?.availability))patch.availability=req.body.availability;if(['left','right','both'].includes(req.body?.preferred_foot))patch.preferred_foot=req.body.preferred_foot;
    if(!Object.keys(patch).length)return res.status(400).json({error:'No valid player fields supplied.'});
    const {data,error}=await db.from('players').update(patch).eq('id',player.id).select().single();
    if(error)return res.status(500).json({error:'Could not update player.'});res.json({player:data});
  });
  app.get('/api/teams/:teamId/matches',auth,member,async(req,res)=>{
    const {data,error}=await db.from('matches').select('*').eq('team_id',req.params.teamId).order('played_at',{ascending:false}).limit(100);
    if(error)return res.status(500).json({error:'Could not load matches.'});res.json({matches:data});
  });
  app.post('/api/teams/:teamId/matches',auth,member,async(req,res)=>{
    const home=clean(req.body?.home_team,100),away=clean(req.body?.away_team,100);
    if(!home||!away)return res.status(400).json({error:'Home and away team names are required.'});
    const {data,error}=await db.from('matches').insert({team_id:req.params.teamId,home_team:home,away_team:away,venue:clean(req.body?.venue,160)||null,played_at:req.body?.played_at||new Date().toISOString(),competition:clean(req.body?.competition,120)||null,home_score:Number.isInteger(req.body?.home_score)?req.body.home_score:0,away_score:Number.isInteger(req.body?.away_score)?req.body.away_score:0,created_by:req.user.id}).select().single();
    if(error)return res.status(500).json({error:'Could not create match.'});res.status(201).json({match:data});
  });
  app.get('/api/matches/:matchId/events',auth,async(req,res)=>{
    const {data:match}=await db.from('matches').select('id,team_id').eq('id',req.params.matchId).maybeSingle();
    if(!match)return res.status(404).json({error:'Match not found.'});
    const {data:access}=await db.from('team_members').select('role').eq('team_id',match.team_id).eq('user_id',req.user.id).maybeSingle();
    if(!access)return res.status(403).json({error:'You are not a member of this team.'});
    const {data,error}=await db.from('match_events').select('*').eq('match_id',match.id).order('occurred_at');
    if(error)return res.status(500).json({error:'Could not load match events.'});res.json({events:data});
  });
  app.post('/api/matches/:matchId/events',auth,async(req,res)=>{
    const {data:match}=await db.from('matches').select('id,team_id').eq('id',req.params.matchId).maybeSingle();
    if(!match)return res.status(404).json({error:'Match not found.'});
    const {data:access}=await db.from('team_members').select('role').eq('team_id',match.team_id).eq('user_id',req.user.id).maybeSingle();
    if(!access)return res.status(403).json({error:'You are not a member of this team.'});
    const events=Array.isArray(req.body?.events)?req.body.events.slice(0,1000):[];
    if(!events.length)return res.status(400).json({error:'Provide at least one match event.'});
    const playerIds=[...new Set(events.map(e=>e.player_id).filter(Boolean))];if(playerIds.length){const {data:validPlayers,error:playerError}=await db.from('players').select('id').eq('team_id',match.team_id).in('id',playerIds);if(playerError||validPlayers.length!==playerIds.length)return res.status(400).json({error:'One or more players do not belong to this team.'})}const rows=events.map(e=>({match_id:match.id,player_id:e.player_id||null,event_type:clean(e.event_type,60)||'Coach note',team_side:['home','away','both'].includes(e.team_side)?e.team_side:'both',period:['first','second','extra'].includes(e.period)?e.period:'first',minute:Number.isFinite(e.minute)?Math.max(0,Math.min(150,e.minute)):0,second:Number.isFinite(e.second)?Math.max(0,Math.min(59,e.second)):0,notes:clean(e.notes,1000)||null,source:'manual'}));
    const {data,error}=await db.from('match_events').insert(rows).select();
    if(error)return res.status(500).json({error:'Could not save match events.'});res.status(201).json({events:data});
  });
  app.post('/api/matches/:matchId/player-tracks',auth,async(req,res)=>{
    const {data:match}=await db.from('matches').select('id,team_id').eq('id',req.params.matchId).maybeSingle();
    if(!match)return res.status(404).json({error:'Match not found.'});
    const {data:access}=await db.from('team_members').select('role').eq('team_id',match.team_id).eq('user_id',req.user.id).maybeSingle();
    if(!access)return res.status(403).json({error:'You are not a member of this team.'});
    const assignments=Array.isArray(req.body?.assignments)?req.body.assignments.slice(0,100):[];
    if(!assignments.length)return res.status(400).json({error:'Provide at least one player track assignment.'});
    const ids=[...new Set(assignments.map(x=>x.player_id).filter(Boolean))];
    const {data:players,error:playerError}=await db.from('players').select('id').eq('team_id',match.team_id).in('id',ids);
    if(playerError||players.length!==ids.length)return res.status(400).json({error:'One or more players do not belong to this team.'});
    const rows=assignments.map(x=>({match_id:match.id,player_id:x.player_id,track_key:clean(x.track_key,40),confidence:Number.isFinite(x.confidence)?Math.max(0,Math.min(1,x.confidence)):null,confirmed_by:req.user.id}));
    if(rows.some(x=>!x.track_key))return res.status(400).json({error:'Every track requires a track key.'});
    const {data,error}=await db.from('player_track_assignments').upsert(rows,{onConflict:'match_id,track_key'}).select();
    if(error)return res.status(500).json({error:'Could not save player track assignments.'});
    res.status(201).json({assignments:data});
  });
  app.get('/api/matches/:matchId/player-tracks',auth,async(req,res)=>{
    const {data:match}=await db.from('matches').select('id,team_id').eq('id',req.params.matchId).maybeSingle();
    if(!match)return res.status(404).json({error:'Match not found.'});
    const {data:access}=await db.from('team_members').select('role').eq('team_id',match.team_id).eq('user_id',req.user.id).maybeSingle();
    if(!access)return res.status(403).json({error:'You are not a member of this team.'});
    const {data,error}=await db.from('player_track_assignments').select('*,players(id,name,shirt_number,position)').eq('match_id',match.id);
    if(error)return res.status(500).json({error:'Could not load player track assignments.'});
    res.json({assignments:data});
  });

  app.post('/api/matches/:matchId/video-upload',auth,async(req,res)=>{
    const {data:match}=await db.from('matches').select('id,team_id').eq('id',req.params.matchId).maybeSingle();
    if(!match)return res.status(404).json({error:'Match not found.'});
    const {data:access}=await db.from('team_members').select('role').eq('team_id',match.team_id).eq('user_id',req.user.id).maybeSingle();
    if(!access)return res.status(403).json({error:'You are not a member of this team.'});
    const ext=['mp4','mov','webm'].includes(clean(req.body?.extension,8).toLowerCase())?clean(req.body.extension,8).toLowerCase():'mp4';
    const path=match.team_id+'/'+match.id+'/'+crypto.randomUUID()+'.'+ext;
    const {data,error}=await db.storage.from('match-videos').createSignedUploadUrl(path);
    if(error)return res.status(500).json({error:'Could not prepare secure video upload. Check the match-videos storage bucket.'});
    await db.from('matches').update({video_path:path,status:'recorded'}).eq('id',match.id);res.status(201).json({path,token:data.token,signedUrl:data.signedUrl,bucket:'match-videos'});
  });
}
