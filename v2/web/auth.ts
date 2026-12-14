import { DrizzleAdapter } from "@auth/drizzle-adapter";
import NextAuth from "next-auth";
import { accounts, db, sessions, users, verificationTokens } from "@cvbot/db";
import { isAllowed, providers } from "./lib/auth-rules.ts";

export { isAllowed };

// Secrets come only from env: AUTH_SECRET (read by Auth.js), AUTH_RESEND_KEY, EMAIL_FROM, ALLOWED_EMAILS, DATABASE_URL.
// Lazy config: db() needs DATABASE_URL, which `next build` does not have.
export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  adapter: DrizzleAdapter(db(), { usersTable: users, accountsTable: accounts, sessionsTable: sessions, verificationTokensTable: verificationTokens }),
  // JWT sessions: the e2e credentials bypass (R4) can't use database sessions, and one strategy keeps test and prod alike.
  session: { strategy: "jwt" },
  providers: providers(),
  pages: { signIn: "/signin", error: "/signin", verifyRequest: "/signin?sent=1" },
  callbacks: {
    authorized: ({ auth }) => !!auth, // proxy.ts: signed-out visitors go to the sign-in page
    signIn: ({ user }) => isAllowed(user.email ?? ""),
    session: ({ session, token }) => {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
}));
