import { SignJWT, jwtVerify } from "jose";

type ExtTokenPayload = {
  typ: "devpulse-ext";
  uid: string;
  gh: string;
};

function secretKey() {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("Missing NEXTAUTH_SECRET");
  return new TextEncoder().encode(secret);
}

export async function mintExtToken(params: { userId: string; githubAccessToken: string; ttlSeconds?: number }) {
  const ttlSeconds = params.ttlSeconds ?? 60 * 60 * 24 * 7; // 7 days
  const now = Math.floor(Date.now() / 1000);
  const exp = now + ttlSeconds;
  const payload: ExtTokenPayload = {
    typ: "devpulse-ext",
    uid: params.userId,
    gh: params.githubAccessToken,
  };

  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt(now)
    .setExpirationTime(exp)
    .sign(secretKey());

  return { token, exp };
}

export async function verifyExtToken(token: string) {
  const { payload } = await jwtVerify(token, secretKey(), {
    algorithms: ["HS256"],
  });

  const typ = payload.typ;
  const uid = payload.uid;
  const gh = payload.gh;
  if (typ !== "devpulse-ext") throw new Error("Invalid token type");
  if (typeof uid !== "string" || !uid) throw new Error("Invalid token uid");
  if (typeof gh !== "string" || !gh) throw new Error("Invalid token github access token");

  return { userId: uid, githubAccessToken: gh };
}

