import type { NextAuthOptions } from "next-auth";
import GitHub from "next-auth/providers/github";
import { prisma } from "@/lib/db";
import { adminAllowlistFromEnv } from "@/lib/admin";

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

        const githubId = typeof p.id === "number" ? String(p.id) : null;
        const username = (p.login ?? "").trim();
        if (githubId && username) {
          const isAllowlistedAdmin = adminAllowlistFromEnv().has(username.toLowerCase());
          try {
            await prisma.user.upsert({
              where: { githubId },
              update: {
                username,
                name: (p.name ?? user.name ?? null) ?? null,
                email: user.email ?? null,
                avatarUrl: (p.avatar_url ?? user.image ?? null) ?? null,
                ...(isAllowlistedAdmin ? { role: "ADMIN" } : {}),
              },
              create: {
                githubId,
                username,
                name: (p.name ?? user.name ?? null) ?? null,
                email: user.email ?? null,
                avatarUrl: (p.avatar_url ?? user.image ?? null) ?? null,
                ...(isAllowlistedAdmin ? { role: "ADMIN" } : {}),
              },
            });
          } catch (e) {
            // If a placeholder user exists with the same username (e.g. DB reset while cookie persists),
            // claiming it avoids unique(username) conflicts on create.
            try {
              await prisma.user.update({
                where: { username },
                data: {
                  githubId,
                  name: (p.name ?? user.name ?? null) ?? null,
                  email: user.email ?? null,
                  avatarUrl: (p.avatar_url ?? user.image ?? null) ?? null,
                  ...(isAllowlistedAdmin ? { role: "ADMIN" } : {}),
                },
              });
            } catch (e2) {
              console.error("[auth] failed to upsert user:", e, e2);
            }
          }
        }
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

