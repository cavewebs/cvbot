import { redirect } from "next/navigation";
import { getProfile } from "../lib/queries.ts";
import { requireUserId } from "../lib/session.ts";

export default async function Home() {
  const userId = await requireUserId();
  redirect((await getProfile(userId)) ? "/feed" : "/setup/cv");
}
