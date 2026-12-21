# Abatis Tree Services website

Static site for abatisdublintreeservices.com, ready for Vercel. No build step: Vercel serves the files as they are.

- `vercel.json` forwards the old WordPress addresses to the new pages, and marks this copy `noindex` so it doesn't compete with the real domain in Google. Remove that header when this becomes the live site.
- The quote and call-back forms need the PHP lead system (in the full hosting package), which Vercel doesn't run. On Vercel they show an error with Paddy's phone number instead.
