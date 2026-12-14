import type { ReactNode } from "react";
import { auth, signOut } from "../auth.ts";
import "./globals.css";

export const metadata = { title: "cvbot" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const session = await auth();
  return (
    <html lang="en">
      <body>
        <header>
          <nav aria-label="Main">
            <strong>cvbot</strong>
            {session && (
              <>
                <a href="/feed">Matches</a>
                <a href="/applications">Applications</a>
                <a href="/setup/cv">Setup</a>
                <form
                  action={async () => {
                    "use server";
                    await signOut({ redirectTo: "/signin" });
                  }}
                >
                  <button type="submit">Sign out</button>
                </form>
              </>
            )}
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
