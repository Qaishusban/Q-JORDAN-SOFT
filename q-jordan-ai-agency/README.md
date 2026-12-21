# Q-JORDAN AI AGENCY — independent development folder
Static bilingual prototype with Supabase-authenticated internal server operations. Deploy only this folder as the Vercel root. Public source contains no live project URL, account email, or keys. Vercel Hobby development preview is noncommercial and intentionally starts in local demo mode. Do not deploy commercial use on Hobby.
## Database
Apply database/ai_agency.sql only on a fresh target (the Q-JORDAN-SOFT production schema is already created). Provision the verified owner separately in ai_agency.workspaces using the owner UUID selected by the database administrator; do not commit identity data. Apply database/agent_operations.sql once. Existing public RPC wrappers restrict access to authenticated owner.
## Environment (future authorized hosting)
QJA_SUPABASE_URL and QJA_SUPABASE_PUBLISHABLE_KEY are optional build settings; use only the publishable browser key, never service role. Review shared-project security issues before exposing live config in a public deployment. Set them only after approval. 
## Operation
The 11 roles use database-backed rule execution and review/approval, not generative AI. No social API calls, external messaging, paid model invocation, or ad spending. Model providers, OAuth and platform approvals are later integrations.
