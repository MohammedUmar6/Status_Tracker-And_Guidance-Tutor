# Publish StudyTrack

StudyTrack is a static site hosted by GitHub Pages. Supabase provides email/password accounts and the database. Each signed-in account can read, add, and delete only its own records.

## For students using the live app

Students do not need to host or install anything. Share the public app URL with them: [Open StudyTrack](https://mohammedumar6.github.io/Status_Tracker-And_Guidance-Tutor/). They create an account or sign in there; their records are stored in the shared Supabase project but private to their own account.

The app owner sets up hosting, Supabase, and any Google/GitHub OAuth providers once. Students only need an enabled sign-in option. The rest of this guide is for the app owner or anyone deploying a separate copy of StudyTrack.

## 1. Create the Supabase backend

1. Create a Supabase project at [supabase.com](https://supabase.com/).
2. In the project SQL Editor, run the contents of `supabase-setup.sql`.
3. In Project Settings → API, copy the Project URL and the **publishable** key (or legacy `anon` key) into `supabase-config.js`.
4. Never put a `service_role` key in this website. The publishable/anon key is visible to visitors; the database's row-level security policies protect records.
5. In Authentication → URL Configuration, set the Site URL and allowed redirect URL to the eventual GitHub Pages address: `https://GITHUB-USERNAME.github.io/REPOSITORY/`.

## Enable Google and GitHub sign-in

The sign-in screen offers email/password and Google/GitHub. A first successful OAuth sign-in creates the student's Supabase account automatically. OAuth confirms access to a provider account; it does not prove a user's real-world identity.

1. In Supabase Authentication → URL Configuration, add the exact GitHub Pages URL (including the repository path and trailing slash) to the allowed redirect URLs.
2. In Google Cloud Console, create an OAuth client ID for a web application. Add Supabase's callback URL, shown in Supabase Authentication → Providers → Google, as an authorized redirect URI. Add the GitHub Pages origin as an authorized JavaScript origin if Google requests one.
3. In GitHub Settings → Developer settings → OAuth Apps, create an OAuth app. Set its callback URL to the Supabase callback URL shown under Authentication → Providers → GitHub.
4. Enter each provider's client ID and client secret only in the matching Supabase provider settings, and enable the provider there. Do not put provider secrets in this repository or in `supabase-config.js`.
5. Test each provider from the deployed site. The provider may show an account chooser or consent screen; the app returns to its dashboard after successful authentication.

## 2. Publish the files to GitHub

1. Create a GitHub repository for the app. A public repository is needed for free GitHub Pages.
2. From the `D:\Coders_Tracker` folder, initialize and push the `main` branch:

   ```powershell
   git init -b main
   git add .
   git commit -m "Publish StudyTrack"
   git remote add origin https://github.com/GITHUB-USERNAME/REPOSITORY.git
   git push -u origin main
   ```

3. In the repository, open Settings → Pages and select **GitHub Actions** as the build and deployment source.
4. The workflow in `.github/workflows/pages.yml` deploys the site on pushes to `main`. The Pages URL appears in the repository's Actions run.
5. Use the exact Pages URL in Supabase's Site URL and allowed redirect URL settings, then test sign-up, email confirmation, sign-in, and record creation.

If an Actions run fails at **Configure GitHub Pages**, check that the Pages source is set to **GitHub Actions** in repository settings, then rerun the workflow or push a new commit to `main`.

The Supabase URL and publishable/anon key in `supabase-config.js` are public browser configuration, not passwords. Do not add private credentials or a service-role key to the repository.

Reminders can notify users only while the site is open. If this app will be used by minors or as part of a school program, confirm the applicable school privacy and consent requirements before collecting student records.
