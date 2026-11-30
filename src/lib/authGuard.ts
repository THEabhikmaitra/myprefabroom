import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export interface AuthenticatedActor {
  id: string;
  email: string;
  name: string | null;
  role: string;
  status: string;
  vendorId?: string;
  vendorApprovalStatus?: string;
}

export function isLocalAdminAllowed(): boolean {
  if (process.env.ALLOW_REMOTE_ADMIN === "true") return true;
  if (process.env.NODE_ENV !== "production") return true;
  try {
    const h = headers();
    const rawHost = (h.get("host") || "").trim().toLowerCase();
    // Strip :port while handling both bracketed IPv6 ([::1]:port) and host:port
    let hostname = rawHost;
    if (rawHost.startsWith("[")) {
      hostname = rawHost.replace(/:\d+$/, "");
    } else if (rawHost.indexOf(":") === rawHost.lastIndexOf(":")) {
      hostname = rawHost.replace(/:\d+$/, "");
    }
    return (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "::1" ||
      hostname === "[::1]"
    );
  } catch {
    return false;
  }
}

export async function requireRole(
  allowedRoles?: string[]
): Promise<{ actor: AuthenticatedActor; error?: never } | { actor?: never; error: NextResponse }> {
  const isAdminOnlyRoute =
    Boolean(allowedRoles && allowedRoles.length > 0) &&
    allowedRoles!.every((r) => r === "ADMIN");

  // Enforce local workstation restriction whenever ADMIN-only access is requested
  if (isAdminOnlyRoute && !isLocalAdminAllowed()) {
    return {
      error: NextResponse.json(
        { error: "Admin console is restricted to local workstation only." },
        { status: 403 }
      ),
    };
  }

  const session = await getServerSession(authOptions);
  const sessionUserId = (session?.user as any)?.id;
  const sessionEmail = session?.user?.email?.toLowerCase().trim();

  if (!sessionUserId && !sessionEmail) {
    return {
      error: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }

  const includeProfile = {
    vendorProfile: {
      select: { id: true, approvalStatus: true },
    },
  };
  let user = sessionUserId
    ? await prisma.user.findUnique({
        where: { id: String(sessionUserId) },
        include: includeProfile,
      })
    : null;
  if (!user && sessionEmail) {
    user = await prisma.user.findUnique({
      where: { email: sessionEmail },
      include: includeProfile,
    });
  }

  if (!user) {
    return {
      error: NextResponse.json({ error: "Account not found" }, { status: 401 }),
    };
  }

  if (user.status !== "ACTIVE") {
    return {
      error: NextResponse.json(
        { error: `Account is ${user.status.toLowerCase()}${user.banReason ? `: ${user.banReason}` : ""}` },
        { status: 403 }
      ),
    };
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return {
      error: NextResponse.json(
        { error: `Access denied. Requires role: ${allowedRoles.join(" or ")}` },
        { status: 403 }
      ),
    };
  }

  // Prevent ADMIN elevation on vendor/admin-shared endpoints from remote hosts
  if (
    user.role === "ADMIN" &&
    allowedRoles &&
    !allowedRoles.includes("BUYER") &&
    !isLocalAdminAllowed()
  ) {
    return {
      error: NextResponse.json(
        { error: "Admin console is restricted to local workstation only." },
        { status: 403 }
      ),
    };
  }

  return {
    actor: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      vendorId: user.vendorProfile?.id,
      vendorApprovalStatus: user.vendorProfile?.approvalStatus,
    },
  };
}

export async function logAdminAction(
  actorId: string,
  action: string,
  targetType: string,
  targetId?: string,
  diffObj?: unknown
) {
  try {
    await prisma.adminAuditLog.create({
      data: {
        actorId,
        action,
        targetType,
        targetId: targetId || null,
        diffJson: diffObj ? JSON.stringify(diffObj) : null,
      },
    });
  } catch (e) {
    console.error("AdminAuditLog error:", e);
  }
}
