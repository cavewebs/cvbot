// Next 16's name for middleware. A fast redirect for signed-out visitors; every page and action still checks the session itself.
export { auth as proxy } from "./auth.ts";

export const config = { matcher: ["/((?!api/auth|signin|_next/|favicon.ico).*)"] };
