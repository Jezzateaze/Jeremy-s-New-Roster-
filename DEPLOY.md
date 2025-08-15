# Deploy to Vercel (free)

## Quick Deploy (no code needed)
1. Go to https://vercel.com (sign in with Google/Apple/GitHub).
2. Click **New Project → Import**.
3. Drag-and-drop the folder you unzipped (or this ZIP). Vercel will upload it as a static site.
4. Ensure the **Project Settings** show:
   - **Framework Preset:** Other
   - Root contains `index.html` and `vercel.json`.
5. Click **Deploy**. Your app will be live on a vercel.app URL in ~30 seconds.
6. On your phone, open the URL → **Share → Add to Home Screen** to install it like an app.

## Git-based Deploy (optional)
1. Create a new GitHub repo and push these files.
2. In Vercel, **New Project → Import Git Repository**.
3. Deploy. Every push to `main` will auto-redeploy.

No server is required — this is a static PWA that saves to your browser's storage.
