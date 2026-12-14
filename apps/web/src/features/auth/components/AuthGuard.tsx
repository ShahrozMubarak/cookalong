"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { copy, ROUTES } from "@cookalong/config";
import { ErrorState } from "@cookalong/ui";
import { sanitizeReturnTo } from "@/lib/intent";
import { isOpenAccessTesting } from "@/lib/open-access";
import { useSession } from "@/lib/session";
import type { MockUserProfile } from "@/mocks/fixtures/users";

export function AuthGuard({
  allowedRoles,
  children,
}: {
  allowedRoles?: Array<MockUserProfile["role"]>;
  children: ReactNode;
}) {
  const openAccess = isOpenAccessTesting();
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname() ?? "/";

  useEffect(() => {
    if (openAccess) return;
    if (session.status === "guest") {
      const target = sanitizeReturnTo(pathname, ROUTES.feed);
      router.replace(`${ROUTES.login}?returnTo=${encodeURIComponent(target)}`);
      return;
    }
    if (session.user?.status === "suspended") {
      router.replace(ROUTES.suspended);
    }
  }, [openAccess, pathname, router, session.status, session.user?.status]);

  if (openAccess) {
    return <>{children}</>;
  }

  if (session.status === "loading" || session.status === "guest") {
    return (
      <div className="p-6 text-sm" role="status" aria-live="polite">
        {copy.common.loading}
      </div>
    );
  }

  if (session.user?.status === "suspended") {
    return (
      <div className="p-6 text-sm" role="status">
        {copy.common.loading}
      </div>
    );
  }

  if (
    allowedRoles &&
    session.user &&
    !allowedRoles.includes(session.user.role)
  ) {
    return (
      <main className="mx-auto max-w-xl p-6">
        <ErrorState message={copy.common.noPermission} />
      </main>
    );
  }

  return <>{children}</>;
}
