# Publish StudyTrack

StudyTrack is a static site hosted by GitHub Pages. Supabase provides email/password accounts and the database. Each signed-in account can read, add, and delete only its own records.

## 1. Create the Supabase backend

1. Create a Supabase project at [supabase.com](https://supabase.com/).
2. In the project SQL Editor, run the contents of `supabase-setup.sql`.
3. In Project Settings → API, copy the Project URL and the **publishable** key (or legacy `anon` key) into `supabase-config.js`.
4. Never put a `service_role` key in this website. The publishable/anon key is visible to visitors; the database's row-level security policies protect records.
5. In Authentication → URL Configuration, set the Site URL and allowed redirect URL to the eventual GitHub Pages address: `https://GITHUB-USERNAME.github.io/REPOSITORY/`.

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
