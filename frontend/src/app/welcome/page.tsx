import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { authOptions } from "@/auth";

export default async function WelcomePage() {
  const session = await getServerSession(authOptions);

  if (!session?.githubLogin) redirect("/");

  redirect(`/${session.githubLogin}`);
}
