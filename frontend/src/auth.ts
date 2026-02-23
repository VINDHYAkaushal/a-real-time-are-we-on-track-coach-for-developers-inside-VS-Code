import type { NextAuthOptions } from "next-auth";
import GitHub from "next-auth/providers/github";
import { supabase } from "@/lib/supabase";

const useSecureCookies = process.env.NODE_ENV === "production";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  secret: process.env.NEXTAUTH_SECRET,
  pages: {
    // Keep UX on owned pages (no default NextAuth pages).
    signIn: "/",
    error: "/",
  },
  cookies: {
    state: {
      name: "next-auth.state",
      options: { httpOnly: true, sameSite: "lax", path: "/", secure: useSecureCookies },
    },
    pkceCodeVerifier: {
      name: "next-auth.pkce.code_verifier",
      options: { httpOnly: true, sameSite: "lax", path: "/", secure: useSecureCookies },
    },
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
    async signIn({ user, account, profile }) {
      if (account?.provider === "github" && profile) {
        const p = profile as {
          id?: number;
          login?: string;
          name?: string;
          avatar_url?: string;
        };

        const { error } = await supabase.from("users").upsert(
          {
            github_id: String(p.id),
            username: p.login ?? "",
            name: p.name ?? user.name ?? null,
            email: user.email ?? null,
            avatar_url: p.avatar_url ?? user.image ?? null,
          },
          { onConflict: "github_id" }
        );

        if (error) console.error("[auth] failed to upsert user:", error.message);
      }
      return true;
    },
    async redirect({ url, baseUrl }) {
      // After sign-in, send to /welcome which redirects to /${githubLogin}.
      if (url === baseUrl || url === `${baseUrl}/`) return `${baseUrl}/welcome`;
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      if (url.startsWith(baseUrl)) return url;
      return `${baseUrl}/welcome`;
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

