(() => {
'use strict';
const $=id=>document.getElementById(id),cfg=window.TOUCHLINE_CONFIG||{};
const ready=cfg.SUPABASE_URL?.startsWith('https://')&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_ANON_KEY.startsWith('ADD_')&&cfg.API_BASE_URL?.startsWith('https://');
let supa=null,session=null;
function message(t){$('message').textContent=t;$('message').classList.remove('hidden')}
async function api(path,body={}){const r=await fetch(cfg.API_BASE_URL+path,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw new Error(d.error||'Request failed');return d}
async function refresh(){const {data}=await supa.auth.getSession();session=data.session;if(!session){$('authPanel').classList.remove('hidden');$('accountPanel').classList.add('hidden');$('heading').textContent='Create your account';return}$('authPanel').classList.add('hidden');$('accountPanel').classList.remove('hidden');$('heading').textContent='Welcome to Touchline AI';$('accountEmail').textContent='Signed in as '+session.user.email;try{const r=await fetch(cfg.API_BASE_URL+'/api/billing/status',{headers:{Authorization:'Bearer '+session.access_token}}),d=await r.json();if(d.subscription){$('subscriptionInfo').textContent='Current plan: '+d.subscription.plan+' · '+d.subscription.status+(d.subscription.current_period_end?' · renews / ends '+new Date(d.subscription.current_period_end).toLocaleDateString():'');$('subscriptionInfo').classList.remove('hidden')}else{$('subscriptionInfo').textContent='No active subscription yet. Choose a package above.';$('subscriptionInfo').classList.remove('hidden')}}catch(e){$('subscriptionInfo').textContent='Subscription status will appear once billing is connected.';$('subscriptionInfo').classList.remove('hidden')}}
if(!ready){message('Account setup is not connected yet. Add your Supabase project URL, public anon key and Render service URL to website/config.js, then configure the server environment variables.');$('signIn').disabled=true;$('signUp').disabled=true}else{
supa=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);
$('signIn').onclick=async()=>{try{const {error}=await supa.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(error)throw error;await refresh()}catch(e){message(e.message)}};
$('signUp').onclick=async()=>{try{const {error}=await supa.auth.signUp({email:$('email').value,password:$('password').value,options:{emailRedirectTo:cfg.AUTH_REDIRECT_URL||location.href.split('?')[0]}});if(error)throw error;message('Account created. If email confirmation is enabled, open the confirmation email, then return here to sign in.');await refresh()}catch(e){message(e.message)}};
$('signOut').onclick=async()=>{await supa.auth.signOut();await refresh()};
$('subscribe').onclick=async()=>{try{const d=await api('/api/billing/checkout',{plan:$('plan').value,interval:$('interval').value});location.href=d.url}catch(e){message(e.message)}};
$('manage').onclick=async()=>{try{const d=await api('/api/billing/portal');location.href=d.url}catch(e){message(e.message)}};
supa.auth.onAuthStateChange(()=>refresh());refresh();
}
const params=new URLSearchParams(location.search);if(params.get('plan'))$('plan').value=params.get('plan');if(params.get('checkout')==='success')message('Checkout completed. Your subscription will appear here after Stripe confirms payment.');if(params.get('checkout')==='cancelled')message('Checkout was cancelled. No subscription was started.');
})();