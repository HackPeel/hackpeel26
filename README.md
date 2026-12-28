# hack::peel website

React site for hack::peel, a hackathon for high school students in Peel Region. Next event: May 2, 2027.

```bash
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
```

The page is a ride up the Hazel McCallion Line. Scrolling moves a three.js train through Event, About, History, FAQ and Sponsors. From Sponsors, at Brampton Gateway, a first-person bus trip leads to Join at The Woodlands S.S.

- `src/content.js`: event details, history, sponsors, links and FAQ. Sponsor logos are in `public/sponsors/`
- `src/App.jsx`: section copy
- `src/line.js`: the 19 stations and cross streets, and where each section stops
- `src/glide.js`: scrolling that always lands on a stop
- `src/scene/`: the 3D world, train, bus, school, sky and camera
  - `surfaces.js`: asphalt, concrete, grass and wall textures, drawn at start-up
  - `life.js`: people, birds, rooftops and street furniture, placed by rules
  - `billboard.js`: the sponsor boards, drawn from the tiers in `content.js`
  - `mirror.js`: reflections in the lake and wet streets
  - `finish.js`: glow, sunbeams and colour grading
  - `ride.js`: also holds the quality steps, picked by timing the visitor's device
  - `enrich.js`, `probe.js`: Ultra only. Surface detail for every material, and the live picture of the city that glass reflects
- `src/Skyline.jsx`: the 2D version, used for Superlite, while 3D loads and when WebGL is unavailable
- `src/Graphics.jsx`: the choice of Superlite, Light or Ultra shown before the site opens. The choice is kept in the browser

- `src/account/`: registration form and participant dashboard, served at `/register/` and `/dashboard/`
- `supabase/`: database tables and access rules, and the function that copies registrations to a Google Sheet

Colours: light blues led by `#7fd0ff`, with deep blue `#0b3a66` for text and yellow `#ffb81f` for the bus. The page's are set at the top of `src/styles.css`.

## Turning on registration

Until this is done, the Register page says registration isn't open yet.

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com). Pick the Canada (Central) region to keep the data in Canada.
2. Create the tables. The project ref is the first part of the project URL.

   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

3. Copy `.env.example` to `.env.local` and fill in the project URL and **publishable** key. Set the same two variables wherever the site is hosted, then rebuild.
4. In Authentication, URL Configuration, set the Site URL to the live address. Add `https://YOUR_SITE/dashboard/` and `http://localhost:5173/dashboard/` as redirect URLs.
5. In Authentication, Emails, edit both the **Magic Link** and **Confirm signup** templates to include the link and the code:

   ```html
   <p><a href="{{ .ConfirmationURL }}">Sign in to hack::peel</a></p>
   <p>Or enter this code: <strong>{{ .Token }}</strong></p>
   ```

6. Connect an email provider under Authentication, Emails, SMTP Settings. Supabase's built-in sender is only for testing: it sends a few emails an hour, and only to members of the project. Raise the email limit under Rate Limits before announcing registration.

### 2. Google Sheet

1. Create a sheet and name one tab `Registrations`. The sync rewrites columns A to L of that tab, so keep notes in another tab. Edits there don't change the database.
2. In [Google Cloud](https://console.cloud.google.com), create a project, turn on the Google Sheets API, create a service account and download a JSON key for it.
3. Share the sheet with the service account's `client_email` as an Editor.
4. Make up a long random secret, then store the function's settings and deploy it. The sheet ID is the long part of the sheet's address. Keep the key file out of this folder.

   ```bash
   openssl rand -hex 32
   npx supabase secrets set SYNC_SECRET=THE_SECRET SHEET_ID=THE_SHEET_ID GOOGLE_SERVICE_ACCOUNT="$(cat ~/Downloads/key.json)"
   npx supabase functions deploy sync-sheet
   ```

5. Tell the database where the function is. Run this in the Supabase SQL editor:

   ```sql
   select vault.create_secret('https://YOUR_PROJECT_REF.supabase.co/functions/v1/sync-sheet', 'sync_sheet_url');
   select vault.create_secret('THE_SECRET', 'sync_sheet_secret');
   select public.sync_sheet();
   ```

The sheet updates after every registration, edit, team change and cancellation. If it falls behind, run `select public.sync_sheet();` again and check the function's log.

The sheet holds students' contact, dietary and emergency details. Share it only with organizers who need it, never by public link, and delete it with the registrations after the event.

### Confirming students

In the Supabase table editor, change `status` in `registrations` to `confirmed` or `waitlisted`. The student's dashboard and the sheet follow.
