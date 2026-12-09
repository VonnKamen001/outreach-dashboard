// GET /api/live → checks Gmail for anything new since the last check (replies, your follow-ups,
// outreach you sent from Gmail itself). The dashboard calls this every ~20 seconds while it's open.
import { protect } from "./_lib/http.mjs";
import { checkChanges } from "./_lib/live.mjs";
import { json } from "./_lib/session.mjs";

export default protect(async () => json(await checkChanges()));

export const config = { path: "/api/live" };
