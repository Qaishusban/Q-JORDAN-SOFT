import {writeFileSync} from "node:fs";
const url=process.env.QJA_SUPABASE_URL||"",key=process.env.QJA_SUPABASE_PUBLISHABLE_KEY||"";
if(key && !key.startsWith("sb_publishable_")) throw Error("Use a publishable browser key only.");
if(url && !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) throw Error("Invalid Supabase URL");
writeFileSync("dist/cloud-config.js","window.QJA_CONFIG="+JSON.stringify({url,key})+";\n");
