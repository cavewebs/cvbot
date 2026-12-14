// Next 16's name for middleware. A fast redirect for signed-out visitors; every page and action still checks the session itself.
// /tap/<token> is public (R37): the emailed token is its credential.
export { auth as proxy } from "./auth.ts";

export const config = { matcher: ["/((?!api/auth|signin|tap/|_next/|favicon.ico).*)"] };
