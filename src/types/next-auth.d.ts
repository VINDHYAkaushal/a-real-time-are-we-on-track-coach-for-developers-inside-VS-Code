import "next-auth";

declare module "next-auth" {
  interface User {
    githubLogin?: string | null;
  }

  interface Session {
    accessToken?: string;
    githubLogin?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string;
    githubLogin?: string;
  }
}

