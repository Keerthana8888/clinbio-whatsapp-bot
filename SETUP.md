# ClinBioSciences WhatsApp Bot — Free Setup Guide

Total cost: $0 (Meta's free tier covers ~1,000 conversations/month; Render's free tier hosts the bot).

## Step 1 — Get your Meta credentials
1. Go to developers.facebook.com → My Apps → your WhatsApp app → WhatsApp → API Setup
2. Copy the **Temporary access token** and **Phone number ID**
   (Temporary token expires in 24h — Step 5 below shows how to make it permanent)

## Step 2 — Push this code to GitHub
1. Create a free GitHub account if you don't have one (github.com)
2. Create a new repository, e.g. `clinbio-whatsapp-bot`
3. Upload these 3 files: `index.js`, `package.json`, `SETUP.md`
   (Easiest: use GitHub's "Upload files" button in the browser — no command line needed)

## Step 3 — Deploy free on Render
1. Go to render.com → sign up free (can use your GitHub login)
2. Click **New +** → **Web Service**
3. Connect your GitHub repo (`clinbio-whatsapp-bot`)
4. Settings:
   - Runtime: **Node**
   - Build command: `npm install`
   - Start command: `npm start`
   - Instance type: **Free**
5. Under **Environment Variables**, add:
   - `WHATSAPP_TOKEN` = (your access token from Step 1)
   - `PHONE_NUMBER_ID` = (your phone number ID from Step 1)
   - `VERIFY_TOKEN` = any word you choose, e.g. `clinbio_verify_123`
6. Click **Create Web Service** — Render gives you a live URL like:
   `https://clinbio-whatsapp-bot.onrender.com`

## Step 4 — Connect the webhook in Meta
1. Back in developers.facebook.com → your app → WhatsApp → Configuration
2. Click **Edit** next to Webhook
3. Callback URL: `https://clinbio-whatsapp-bot.onrender.com/webhook`
4. Verify token: the same value you set as `VERIFY_TOKEN` in Render
5. Click **Verify and Save**
6. Under "Webhook fields," subscribe to **messages**

## Step 5 — Test it
1. On the Meta API Setup page, there's a test number you can message from your own WhatsApp
2. Send "hi" — the bot should reply with the course menu
3. Walk through the flow to confirm it works end-to-end

## Step 6 — Make the token permanent (so it doesn't expire in 24h)
1. In Meta Business Settings → System Users → create a system user
2. Generate a permanent token with `whatsapp_business_messaging` permission
3. Replace `WHATSAPP_TOKEN` in Render's environment variables with this permanent one

## Step 7 — Go live with your real number
By default Meta gives you a test number. To use ClinBioSciences' actual WhatsApp number:
1. WhatsApp → API Setup → Add phone number
2. Follow Meta's verification steps (OTP to that number)
3. Update `PHONE_NUMBER_ID` in Render to the new number's ID

## Step 8 — Connect the free Google Sheets CRM
Leads (name, phone, email, course, etc.) can be saved automatically into a Google Sheet as they're collected.

1. Go to sheets.google.com → create a new blank spreadsheet → name it "ClinBioSciences Leads"
2. In row 1, add these column headers exactly:
   `Timestamp | Name | Phone | Email | Qualification | Course | Preferred Time | Source | Status`
3. Click **Extensions → Apps Script**
4. Delete the placeholder code, and paste in the full contents of `google_sheets_receiver.gs` (included in this bundle)
5. Click **Deploy → New deployment**
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Click **Deploy** → it will ask you to authorize — approve it (it's your own script, safe to allow)
7. Copy the **Web app URL** it gives you (looks like `https://script.google.com/macros/s/XXXXXXXX/exec`)
8. Go back to Render → your bot's **Environment Variables** → add:
   - `SHEET_WEBHOOK_URL` = the URL you just copied
9. Render will auto-redeploy. Test by completing a full WhatsApp booking flow — a new row should appear in your Google Sheet within a couple seconds.

**What you get:** every completed enquiry becomes a new row in your sheet automatically — sortable, filterable, shareable with your HR team, and exportable to Excel anytime. Add a "Status" dropdown (New / Contacted / Enrolled / Not Interested) so your team can track follow-ups manually.

**Tip:** Share the sheet with your HR team (View or Edit access) so they see new leads in real time without needing access to Render or Meta at all.

## Notes
- **Free tier limit**: Meta gives 1,000 free "conversations" per month (a conversation = a 24h window of messaging with one user). Beyond that, each conversation costs a small fee (varies by country/category).
- **Render free tier**: the server may "sleep" after 15 minutes of no traffic and take a few seconds to wake up on the next message — fine for moderate volume, but if you outgrow it, Render's paid tier ($7/mo) keeps it always-on instantly.
