# Contact form on Supabase

GitHub Pages can't run the FastAPI backend, so the contact form can post to a Supabase Edge
Function instead. It takes the same request and returns the same response as `POST /api/contact`.

1. Pick a Supabase project and apply `migrations/20261203000000_contact_messages.sql`.
2. Deploy `functions/api` as a function named `api` with JWT verification **off** (it is a public form;
   it validates input, allows only this site's origins and limits each address to 5 messages an hour).
   Optionally set an `IP_SALT` secret.
3. Set the repository variable `VITE_API_URL` to `https://<project-ref>.supabase.co/functions/v1` and
   re-run the deploy workflow. The form appears as soon as that variable is set.

Messages land in the `contact_messages` table (Table Editor in the Supabase dashboard). Row level
security is on with no policies, so they can't be read through the public API.

Note: projects on Supabase's free plan pause after a week without activity, and a paused project
can't receive messages. Keep the project active (or on a paid plan) while the form is live.
