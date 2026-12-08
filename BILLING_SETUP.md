# Touchline AI accounts and subscriptions setup

This commit adds the account page and Stripe/Supabase integration code. It is not live until the services and secrets below are configured and tested.

## 1. Create Supabase project
- Create a project at https://supabase.com/
- In SQL Editor, run `supabase/schema.sql`.
- In Authentication > URL Configuration, add the GitHub Pages account URL to allowed redirect URLs if email confirmation is enabled.
- Copy Project URL and the public anon key into `website/config.js`.
- Copy the service-role key into Render only. Never place it in website files.

## 2. Create Stripe products and prices
Create four recurring products: Basic £4.99/month, Coach £9.99/month, Club £14.99/month, Elite £24.99/month.
Create annual recurring prices too if annual billing is offered; decide the annual amounts before launch.
Copy each Stripe Price ID into the matching Render environment variable below.
Configure the Stripe customer portal to allow customers to update payment methods and cancel subscriptions.

## 3. Stripe webhook
Create a webhook endpoint:
`https://YOUR-RENDER-SERVICE.onrender.com/api/billing/webhook`
Subscribe to:
- checkout.session.completed
- customer.subscription.created
- customer.subscription.updated
- customer.subscription.deleted
Copy the webhook signing secret into Render.

## 4. Render environment variables
- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY
- STRIPE_SECRET_KEY
- STRIPE_WEBHOOK_SECRET
- PUBLIC_SITE_URL = https://87858d5zsz-beep.github.io/touchline-ai./website
- STRIPE_PRICE_BASIC_MONTHLY
- STRIPE_PRICE_COACH_MONTHLY
- STRIPE_PRICE_CLUB_MONTHLY
- STRIPE_PRICE_ELITE_MONTHLY
- STRIPE_PRICE_BASIC_ANNUAL (optional until annual pricing is set)
- STRIPE_PRICE_COACH_ANNUAL (optional)
- STRIPE_PRICE_CLUB_ANNUAL (optional)
- STRIPE_PRICE_ELITE_ANNUAL (optional)

Set ALLOWED_ORIGINS to include https://87858d5zsz-beep.github.io. Do not send secret keys in chat or commit them to GitHub.

## 5. Trial
The checkout integration offers a 3-day trial on the first subscription checkout for a billing customer. Trial terms and the amount due after trial are displayed by Stripe Checkout. The customer record marks the trial as used when checkout starts.

## Important limitations before launch
- The existing matchday app still stores match data locally. Shared login and subscription status are added here, but cross-device match/video synchronisation and enforcement of every feature tier still need to be integrated into the app.
- Add annual Stripe prices only after deciding annual pricing.
- Test checkout in Stripe test mode, webhook delivery, cancellation, failed payment, trial expiry, account deletion and mobile browsers before accepting live payments.
- Store policies may require in-app purchase billing for digital features sold inside native iOS/Android apps. Website Stripe checkout is for the web product; native app billing needs separate store-compliant integration.
