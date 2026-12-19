# EKHO site — setup instructions (for you)

The site itself is done and running locally. This is everything left to do to
put it on the internet at **ekhostudio.co**, for free, with Brandon able to
edit it himself.

Total cost: **$0/month** (Netlify's free plan covers hosting, the CMS, forms,
and HTTPS; you already own the domain).

---

## 1. Create a GitHub repo and push the code

```bash
cd /Users/renatorojas/Desktop/EKHO-site
git init
git add .
git commit -m "EKHO site"
```

Then create a new **empty** repo on github.com (no README, no .gitignore —
just the bare repo), and push:

```bash
git branch -M main
git remote add origin https://github.com/<your-username>/ekho-site.git
git push -u origin main
```

## 2. Connect Netlify

1. Go to [app.netlify.com](https://app.netlify.com) and sign up / log in (a
   free account is fine).
2. **Add new site → Import an existing project → Deploy with GitHub**, and
   pick the `ekho-site` repo.
3. Build settings: leave **Build command** blank and **Publish directory**
   as `.` — the site is static, there's nothing to build. (This is already
   set in `netlify.toml`, so Netlify should fill it in automatically.)
4. Click **Deploy**. In under a minute you'll have a live `*.netlify.app`
   URL — that's your site, live on the internet, before you've touched the
   custom domain.

## 3. Turn on Identity + Git Gateway (this is what lets Brandon log in)

1. In the Netlify site dashboard: **Site configuration → Identity → Enable
   Identity**.
2. Under **Registration preferences**, set it to **Invite only** (so
   strangers can't sign themselves up).
3. Scroll to **Services → Git Gateway → Enable Git Gateway**. This is the
   piece that lets the CMS save changes back to GitHub on Brandon's behalf,
   without him ever needing his own GitHub account.
4. Still on the Identity page, under **External providers**, you can leave
   everything off — email + password is enough.

## 4. Invite Brandon

1. Identity tab → **Invite users** → enter `brandong@ekhostudio.co`.
2. He'll get an email with a link to set a password. Once he does, he can
   log in at **ekhostudio.co/admin** and start editing.
3. (Optional but nice) In **Identity → Emails**, you can customize the
   invite email template to say "EKHO" instead of the Netlify default
   wording.

## 5. Turn on form notifications

1. **Site configuration → Forms → Form notifications → Add notification →
   Email notification**.
2. Set it to send to `brandong@ekhostudio.co` (or wherever you want inquiries
   to land — see note below).
3. Submit a real test message through the live site's contact form and
   confirm the email arrives (see "Before you call it done" below).

> **Note on the contact email shown on the site:** the public "Contact"
> section currently shows `brandong@ekhostudio.co`. To change it later —
> e.g. to a dedicated `hello@ekhostudio.co` inbox once you set one up —
> edit it in the CMS (About & Contact → Email). Takes 10 seconds, no code.

## 6. Connect the custom domain

1. **Site configuration → Domain management → Add a domain** → enter
   `ekhostudio.co`.
2. Netlify will show you either:
   - **Option A — point nameservers at Netlify** (simplest; Netlify manages
     all your DNS and HTTPS renews itself silently forever), or
   - **Option B — keep your current DNS provider** and just add the records
     Netlify shows you (usually an `A` record for the bare domain and a
     `CNAME` for `www`).
3. Either way, once DNS points at Netlify, it automatically provisions a
   free HTTPS certificate (Let's Encrypt) within a few minutes — no action
   needed from you.
4. Under **Domain management → HTTPS**, confirm it shows "Netlify managed
   certificate" with a green checkmark.

## Before you call it done — a 3-point test

1. Go to `ekhostudio.co/admin`, log in as Brandon (or with his invite),
   confirm the CMS loads and shows the three collections (About & Contact,
   Artworks, Shows).
2. Publish a small change to an artwork (e.g. toggle a piece hidden, or
   edit a description) and confirm it appears on the live site within
   about a minute.
3. Submit the live contact form with a real message and confirm the email
   notification arrives.

That's the whole checklist — once those three work, the site is fully
self-sufficient and Brandon never needs you (or code) again for routine
updates.

---

## What's placeholder right now

- **4 of the 12 "Continuum" slots** in Artworks are marked hidden with
  placeholder images — they're there so Brandon has room to add new pieces
  later without you touching the CMS config. He can un-hide one, upload a
  real photo, and fill in the details whenever he's ready.
- **Show photos** are all placeholders — I didn't have exhibition install
  photos in the batch you sent. Same process as artworks: upload a photo,
  it replaces the placeholder.
- Two small photo-edge touch-ups are worth a manual pass if you want them
  pixel-perfect (not urgent, both already look good at normal size):
  - The candid portrait (used on the home page) has a small gap cut near
    the crossed knee.
  - The black horizontal piece's right edge is a hair tight compared to
    the original photo (it was the lowest-contrast shot in the set, black
    sculpture on near-black background).
