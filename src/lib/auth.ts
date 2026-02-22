import GitHubProvider from "next-auth/providers/github";
import type { NextAuthOptions } from "next-auth";
import { PrismaAdapter } from "@next-auth/prisma-adapter";

import { prisma } from "@/lib/prisma";

function githubLoginFromProfile(profile: unknown): string | null {
  if (!profile || typeof profile !== "object") return null;
  const login = (profile as { login?: unknown }).login;
  return typeof login === "string" ? login : null;
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  providers: [
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID ?? "",
      clientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
      // Needed for privacy-safe aggregate metrics that include private repos.
      // NOTE: Users must re-consent (sign out/in, sometimes revoke the OAuth app) for scope changes to apply.
      authorization: { params: { scope: "read:user user:email repo read:org" } },
    }),
  ],
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account?.access_token) token.accessToken = account.access_token;
      const login = githubLoginFromProfile(profile);
      if (login) token.githubLogin = login;
      return token;
    },
    async session({ session, token }) {
      if (token.accessToken) session.accessToken = token.accessToken as string;
      if (token.githubLogin) session.githubLogin = token.githubLogin as string;
      if (session.user && token.sub) (session.user as { id?: string }).id = token.sub;
      return session;
    },
  },
  events: {
    async signIn({ user, profile }) {
      const login = githubLoginFromProfile(profile);
      if (!login) return;
      if (user.githubLogin === login) return;
      await prisma.user.update({
        where: { id: user.id },
        data: { githubLogin: login },
      });
    },
  },
  pages: {
    signIn: "/",
  },
};

