import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export type FastAuthUser = {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
};

/**
 * Per-request memoized JWT claim reader using `supabase.auth.getClaims()`.
 * Verifies asymmetric JWTs locally via cached JWKS (falling back to Auth server
 * only for symmetric keys) and deduplicates repeated calls within the same request.
 */
export const getFastAuthUser = cache(async (): Promise<FastAuthUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) {
    return null;
  }

  const claims = data.claims as Record<string, unknown>;
  return {
    id: String(claims.sub),
    email: typeof claims.email === "string" ? claims.email : undefined,
    user_metadata:
      claims.user_metadata && typeof claims.user_metadata === "object"
        ? (claims.user_metadata as Record<string, unknown>)
        : undefined,
  };
});

export async function getFastAuthUserId(): Promise<string | null> {
  const user = await getFastAuthUser();
  return user?.id ?? null;
}

export type LayoutUser = {
  id: string;
  email: string;
  role: string;
  name: string | null;
  photoUrl: string | null;
};

/**
 * Lightweight user query for shared page layouts (/jobs, /workers) that only
 * need role, name, and avatar — avoids loading full dashboard relations.
 */
export const getLayoutUser = cache(async (): Promise<LayoutUser | null> => {
  const authUser = await getFastAuthUser();
  if (!authUser) return null;

  let dbUser = await prisma.user.findUnique({
    where: { id: authUser.id },
    select: {
      id: true,
      email: true,
      role: true,
      workerProfile: { select: { name: true, profilePhotoUrl: true } },
      recruiterProfile: { select: { name: true, profilePhotoUrl: true } },
    },
  });

  if (!dbUser && authUser.email) {
    const role = (authUser.user_metadata?.role as "WORKER" | "RECRUITER") || "WORKER";
    const metaName =
      typeof authUser.user_metadata?.name === "string"
        ? authUser.user_metadata.name
        : authUser.email.split("@")[0];
    try {
      dbUser = await prisma.user.create({
        data: {
          id: authUser.id,
          email: authUser.email,
          role,
          ...(role === "WORKER"
            ? { workerProfile: { create: { name: metaName, skills: [] } } }
            : { recruiterProfile: { create: { name: metaName } } }),
        },
        select: {
          id: true,
          email: true,
          role: true,
          workerProfile: { select: { name: true, profilePhotoUrl: true } },
          recruiterProfile: { select: { name: true, profilePhotoUrl: true } },
        },
      });
    } catch {
      dbUser = await prisma.user.findUnique({
        where: { id: authUser.id },
        select: {
          id: true,
          email: true,
          role: true,
          workerProfile: { select: { name: true, profilePhotoUrl: true } },
          recruiterProfile: { select: { name: true, profilePhotoUrl: true } },
        },
      });
    }
  }

  if (!dbUser) return null;

  const profile =
    dbUser.role === "WORKER" ? dbUser.workerProfile : dbUser.recruiterProfile;

  return {
    id: dbUser.id,
    email: dbUser.email,
    role: dbUser.role,
    name: profile?.name ?? null,
    photoUrl: profile?.profilePhotoUrl ?? null,
  };
});
