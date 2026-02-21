import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function UserAliasPage(props: { params: Promise<{ username: string }> }) {
  const { username } = await props.params;
  redirect(`/${encodeURIComponent(username)}`);
}

