-- Run this in the Supabase SQL Editor for the Touchline AI project.
create table if not exists public.billing_customers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text unique not null,
  trial_used boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text unique,
  plan text not null default 'basic' check (plan in ('basic','coach','club','elite')),
  interval text not null default 'monthly' check (interval in ('monthly','annual')),
  status text not null default 'incomplete',
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.billing_customers enable row level security;
alter table public.subscriptions enable row level security;
create policy "Users can view own subscription" on public.subscriptions for select using (auth.uid() = user_id);
-- No client policies for billing_customers: only the server service-role key may access this table.
