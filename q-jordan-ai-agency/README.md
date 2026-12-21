# Q-JORDAN AI AGENCY — independent development folder
Bilingual agency development workspace. Deploy only this directory as Vercel root. The login screen has an explicit isolated demo mode. Vercel Hobby is used for noncommercial development/testing only.
## Database
The existing q-jordan-soft ai_agency schema is provisioned; do not re-run the initial scripts against it. All four tables enforce RLS. Existing qja_* public RPC wrappers restrict data access to the authenticated owner. A new owner's workspace starts empty, not with demo data.
## Environment
Set QJA_SUPABASE_URL and QJA_SUPABASE_PUBLISHABLE_KEY only in Vercel server environment variables. Never use service-role credentials. The same-origin API /api/agency authenticates via Supabase Auth; it keeps the access token in a secure HttpOnly SameSite cookie (maximum one hour) and allowlists just five agency RPC methods. No client configuration is embedded in static assets. Re-login after session expiry. Do not log request bodies or cookies.
## Operation
11 rule-driven roles, with stored execution and review/approval. No generative model, OAuth, external publishing, ads or payments enabled. Perfume store template only prefills the industry and zero budget; the owner supplies the actual name. Existing shared-project security concerns outside ai_agency require separate review before commercial use. 
