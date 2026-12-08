import Stripe from 'stripe';
import express from 'express';
import { createClient } from '@supabase/supabase-js';

const stripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error('STRIPE_SECRET_KEY is not configured');
  return new Stripe(process.env.STRIPE_SECRET_KEY);
};
const db = () => {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Supabase server credentials are not configured');
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {auth:{persistSession:false}});
};
const plans = {
  basic: {monthly:'STRIPE_PRICE_BASIC_MONTHLY', annual:'STRIPE_PRICE_BASIC_ANNUAL'},
  coach: {monthly:'STRIPE_PRICE_COACH_MONTHLY', annual:'STRIPE_PRICE_COACH_ANNUAL'},
  club: {monthly:'STRIPE_PRICE_CLUB_MONTHLY', annual:'STRIPE_PRICE_CLUB_ANNUAL'},
  elite: {monthly:'STRIPE_PRICE_ELITE_MONTHLY', annual:'STRIPE_PRICE_ELITE_ANNUAL'}
};
async function userFromRequest(req) {
  const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  if(!token) return null;
  const {data,error}=await db().auth.getUser(token);
  if(error||!data.user) return null;
  return data.user;
}
export function registerBillingRoutes(app) {
  app.post('/api/billing/webhook', express.raw({type:'application/json'}), async(req,res)=>{
    let event;
    try {
      if(!process.env.STRIPE_WEBHOOK_SECRET) return res.status(503).send('Webhook not configured');
      event=stripe().webhooks.constructEvent(req.body,req.headers['stripe-signature'],process.env.STRIPE_WEBHOOK_SECRET);
    } catch(e) { return res.status(400).send('Webhook signature verification failed'); }
    try {
      const supa=db();
      if(event.type==='checkout.session.completed') {
        const s=event.data.object, userId=s.metadata?.user_id, plan=s.metadata?.plan;
        if(userId && s.customer) await supa.from('billing_customers').upsert({user_id:userId,stripe_customer_id:s.customer,trial_used:true},{onConflict:'user_id'});
        if(s.subscription && userId) {
          const sub=await stripe().subscriptions.retrieve(s.subscription);
          await saveSubscription(supa,sub,userId,plan);
        }
      }
      if(event.type==='customer.subscription.created'||event.type==='customer.subscription.updated'||event.type==='customer.subscription.deleted') {
        const sub=event.data.object;
        const {data:customer}=await supa.from('billing_customers').select('user_id').eq('stripe_customer_id',sub.customer).maybeSingle();
        const userId=sub.metadata?.user_id||customer?.user_id;
        if(userId) await saveSubscription(supa,sub,userId,sub.metadata?.plan);
      }
      return res.json({received:true});
    } catch(e) { console.error('Stripe webhook processing error',e); return res.status(500).send('Webhook processing failed'); }
  });
  app.post('/api/billing/checkout', async(req,res)=>{
    try {
      const user=await userFromRequest(req); if(!user) return res.status(401).json({error:'Please sign in again.'});
      const {plan,interval='monthly'}=req.body||{};
      if(!plans[plan]||!['monthly','annual'].includes(interval)) return res.status(400).json({error:'Choose a valid package and billing period.'});
      const priceId=process.env[plans[plan][interval]];
      if(!priceId) return res.status(503).json({error:'This package is not configured for checkout yet.'});
      const supa=db();
      let {data:customer}=await supa.from('billing_customers').select('*').eq('user_id',user.id).maybeSingle();
      if(!customer?.stripe_customer_id) {
        const created=await stripe().customers.create({email:user.email,metadata:{user_id:user.id}});
        const {data,error}=await supa.from('billing_customers').upsert({user_id:user.id,stripe_customer_id:created.id,trial_used:false},{onConflict:'user_id'}).select().single();
        if(error) throw error; customer=data;
      }
      const session=await stripe().checkout.sessions.create({
        mode:'subscription',customer:customer.stripe_customer_id,
        line_items:[{price:priceId,quantity:1}],
        allow_promotion_codes:true,
        success_url:process.env.PUBLIC_SITE_URL+'/account.html?checkout=success',
        cancel_url:process.env.PUBLIC_SITE_URL+'/account.html?checkout=cancelled',
        metadata:{user_id:user.id,plan,interval},
        subscription_data:{metadata:{user_id:user.id,plan,interval},...(customer.trial_used?{}:{trial_period_days:3})}
      });
      if(!customer.trial_used) await supa.from('billing_customers').update({trial_used:true}).eq('user_id',user.id);
      return res.json({url:session.url});
    } catch(e) { console.error('Checkout error',e); return res.status(500).json({error:'Could not start checkout. Please try again later.'}); }
  });
  app.post('/api/billing/portal', async(req,res)=>{
    try {
      const user=await userFromRequest(req); if(!user) return res.status(401).json({error:'Please sign in again.'});
      const {data:customer}=await db().from('billing_customers').select('stripe_customer_id').eq('user_id',user.id).maybeSingle();
      if(!customer?.stripe_customer_id) return res.status(404).json({error:'No billing account was found.'});
      const session=await stripe().billingPortal.sessions.create({customer:customer.stripe_customer_id,return_url:process.env.PUBLIC_SITE_URL+'/account.html'});
      return res.json({url:session.url});
    } catch(e) { console.error('Portal error',e); return res.status(500).json({error:'Could not open subscription management.'}); }
  });
  app.get('/api/billing/status', async(req,res)=>{
    try {
      const user=await userFromRequest(req); if(!user) return res.status(401).json({error:'Please sign in.'});
      const {data}=await db().from('subscriptions').select('plan,status,interval,current_period_end,cancel_at_period_end').eq('user_id',user.id).maybeSingle();
      return res.json({subscription:data||null});
    } catch(e) { return res.status(500).json({error:'Could not retrieve subscription.'}); }
  });
}
async function saveSubscription(supa,sub,userId,plan) {
  const periodEnd=sub.current_period_end?new Date(sub.current_period_end*1000).toISOString():null;
  await supa.from('subscriptions').upsert({
    user_id:userId,stripe_customer_id:sub.customer,stripe_subscription_id:sub.id,
    plan:plan||sub.metadata?.plan||'basic',interval:sub.metadata?.interval||'monthly',
    status:sub.status,current_period_end:periodEnd,cancel_at_period_end:!!sub.cancel_at_period_end
  },{onConflict:'user_id'});
}
