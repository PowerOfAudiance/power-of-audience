# Power of Audience — MVP starter

A React + Vite + Supabase creator video community.

## Included
- Email/password signup and login, Google OAuth, and password recovery
- Supabase Auth session handling
- Creator profiles
- Video upload to private Supabase Storage (200 MB starter limit)
- Signed playback URLs for approved videos
- Public guest browsing, home feed, title search and trending-by-likes view
- Likes, comments, follow/unfollow, share link and report submission
- Authenticated unique view counting
- Admin report review dashboard
- GitHub Actions production-build check
- Admin review queue for pending uploads
- Database and Storage Row Level Security policies

## Important: MVP, not a full YouTube-scale service
This is a functional MVP foundation. It does not yet include video transcoding/adaptive streaming/CDN, notifications, copyright detection, automated moderation, creator payouts, payment processing, analytics, or mobile apps. View counts are limited to one count per signed-in account per video; anonymous views are not counted. A production video service needs a dedicated media pipeline and operational monitoring.

## 1. Install
~~~
npm install
cp .env.example .env
npm run dev
~~~

Set these Vite variables in .env and your deployment host:
~~~
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
~~~
Use only the publishable key in the browser. Never put a Supabase secret/service_role key or Google OAuth client secret in frontend code or VITE variables.

## 2. Configure Supabase
1. Create a Supabase project.
2. Open SQL Editor and run supabase/migrations/001_power_of_audience.sql.
3. In Authentication > Providers, enable Email and Google. Add your Google OAuth Client ID and Client Secret in the Supabase dashboard only.
4. In Authentication > URL Configuration, set your deployed Site URL and add redirect URLs such as http://localhost:5173/** and https://YOUR_DOMAIN/**. The same site URL is used as the password-recovery redirect; keep it in the allowed redirect list.
5. Copy the Project URL and publishable key from Supabase Connect/API settings into .env.
6. Confirm the private Storage bucket named videos was created by the migration.

## 3. Assign an administrator
After your own account exists, a trusted project owner must assign the admin role using Supabase Dashboard > Authentication > Users > select the user > Edit app metadata. Set:
~~~
{"role":"admin"}
~~~
Do not let users edit their own app_metadata. The admin review screen is shown only when the signed-in JWT contains this trusted role. Database RLS enforces the same rule.

## 4. Deploy
Run npm run build and deploy the dist directory to a static host. Add the same two Vite variables to the host and configure SPA fallback to index.html. Update Supabase Auth Site URL and Redirect URLs to your production domain.

## Security notes
- Password recovery uses Supabase's recovery email; the app listens for the `PASSWORD_RECOVERY` event and lets the user save a new password.
- RLS is enabled on application tables.
- Users can only submit their own pending videos.
- Only trusted admins can change moderation status.
- The videos bucket is private; signed URLs are created for published videos, an owner's own submissions, or admins.
- Storage uploads and deletes are restricted to each user's UUID folder.
- Public profile fields are readable by anyone. Do not store private personal information in them. Do not store private personal information in them.
- Add rate limits, abuse prevention, content rules, reporting workflows, backups and monitoring before inviting the public.

## References
- Supabase React quickstart: https://supabase.com/docs/guides/getting-started/quickstarts/reactjs
- Supabase Auth: https://supabase.com/docs/guides/auth
- Supabase Storage: https://supabase.com/docs/guides/storage/quickstart
- Supabase security: https://supabase.com/docs/guides/database/secure-data
