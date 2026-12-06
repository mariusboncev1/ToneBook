# Tonebook

Tonebook is a private web app for keeping guitar tones with their songs and albums. It also lets you build a gear library with configurable amp controls and save guitar details with each tone. No audio is recorded or uploaded.

## Requirements

- Node.js 20.19+ or 22.12+
- A Supabase project

## Supabase setup

1. In the Supabase dashboard, open **SQL Editor** and run [`client/supabase/schema.sql`](./client/supabase/schema.sql).
2. Copy the project URL and publishable/anon key from **Project Settings → API**.
3. Copy `.env.example` to `.env` and fill in both server and `VITE_` Supabase values with that URL and key. Use only the publishable/anon key here; never put a service-role key in the browser or this app's environment.
4. In **Authentication → URL Configuration**, set the local site URL to `http://localhost:5173` while developing. Configure the deployed app URL before production use.

The SQL enables row-level security and restricts every operation to the signed-in user's own rows. Email confirmation may be required depending on your Supabase Auth settings.

## Run locally

```sh
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The Express API runs on port 3000; Vite forwards `/api` requests to it.

For a production build, run `npm run build` and then `npm start`. Express serves the generated `client/dist` files. Set `PORT` if the hosting provider assigns a different port.

## Features

- Email/password sign-up and sign-in through Supabase Auth
- Private song tone library with search, create, edit, and delete
- Artist directory with searchable artist selection for tones and albums
- Manually managed albums with artist, JPG/PNG uploads or cover image URLs, release year, notes, and linked song tones
- Manually managed gear (amps, guitars, pedals, and other items); configure which amp controls appear on tones, then set the values per tone
- Tones linked to albums and saved amp presets, with guitar name and type
- Freeform amp brand/model fields and editable 0–10 tone controls
- Voice and EFX presets for CLN, CRH, LEAD, OD1, OD2, REV, DLY, CRS, TRM, and PHR, with custom values supported
- Add or remove named controls; retain extra playing notes
- Responsive layout for desktop and mobile

## Deploy to Vercel

The Vue app is built as a static site, and the Express API is exposed as a Vercel serverless function. Connect this repository to a Vercel project or deploy it with the Vercel CLI. The build command and output directory are configured in [`vercel.json`](./vercel.json).

Before deploying, add these environment variables to the Vercel project for **Production**, **Preview**, and **Development** as needed:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Use the Supabase project URL and publishable/anon key for both key entries. Never use a service-role key. The `VITE_` variables are embedded in the client build, so only use the publishable/anon key.

After deployment, set the deployed HTTPS address as the Supabase **Authentication → URL Configuration** site URL and add any preview URLs to its redirect URL allowlist. Album image uploads use the `album-covers` Supabase Storage bucket configured by the schema.

After updating the app, run the current [`client/supabase/schema.sql`](./client/supabase/schema.sql) in the Supabase SQL Editor. It creates the artist directory and cover storage bucket, and links existing song/album artist names to new artist rows without deleting the original records.
