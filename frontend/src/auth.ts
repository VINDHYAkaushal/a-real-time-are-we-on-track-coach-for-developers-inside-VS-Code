import type { NextAuthOptions } from "next-auth";
import GitHub from "next-auth/providers/github";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  secret: process.env.NEXTAUTH_SECRET,
  pages: {
    // Keep UX on owned pages (no default NextAuth pages).
    signIn: "/",
    error: "/",
  },
  providers: [
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID ?? "",
      clientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
      authorization: {
        params: {
          // Includes private repositories.
          scope: "read:user user:email repo",
        },
      },
    }),
  ],
  callbacks: {
    async redirect({ url, baseUrl }) {
      // Only allow same-origin redirects (avoid landing on callback-like pages).
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      if (url.startsWith(baseUrl)) return url;
      return `${baseUrl}/`;
    },
    async jwt({ token, account, profile }) {
      if (account?.access_token) token.accessToken = account.access_token;

      if (profile && typeof profile === "object") {
        const p = profile as { login?: unknown; avatar_url?: unknown };
        if (typeof p.login === "string") token.githubLogin = p.login;
        if (typeof p.avatar_url === "string") token.picture = p.avatar_url;
      }

      return token;
    },
    async session({ session, token }) {
      session.accessToken = typeof token.accessToken === "string" ? token.accessToken : undefined;
      session.githubLogin = typeof token.githubLogin === "string" ? token.githubLogin : undefined;
      if (session.user && typeof token.picture === "string") session.user.image = token.picture;
      return session;
    },
  },
};

