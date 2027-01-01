import { auth } from "@/lib/auth";
import { SESSION_EXPIRED_PATH } from "@/lib/session-expired";
import { redirect } from "next/navigation";
import { signOut } from "@/lib/auth";
import { NavLinks } from "@/components/nav-links";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import Link from "next/link";
import pkg from "../../package.json";
import prisma from "@/lib/prisma";
import { GlobalSearch } from "@/components/global-search";
import { UpdateNotification } from "@/components/update-notification";
import { hasRole, isEditorSession } from "@/lib/permissions";
import { loadWorkCounts } from "@/lib/attention-counts";
import { UserRole } from "@prisma/client";
import { Suspense } from "react";
import { loadModules } from "@/lib/module-guard";
import { APP_NAME } from "@/lib/app-name";
import { RELEASES_URL } from "@/lib/release-links";
import { versionLabel } from "@/lib/version-label";
import { SessionRefresh } from "@/components/session-refresh";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session) redirect(SESSION_EXPIRED_PATH);

  const modules = await loadModules();
  const navCounts = await loadWorkCounts(prisma, modules, isEditorSession(session));

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SessionRefresh />
      <header className="border-b bg-card sticky top-0 z-10 shadow-sm">
        <div className="max-w-[1800px] w-full mx-auto px-4 sm:px-6 lg:px-8 flex h-14 items-center justify-between gap-4">
          {/* The logo sits outside the clipping box: if the nav pills scroll sideways inside it
              (narrow screens, update banner), the logo stays put instead of being cut off. */}
          <div className="flex items-center min-w-0 flex-1 self-stretch">
            <Link
              href="/dashboard"
              className="font-bold text-sm text-primary mr-3 shrink-0 hidden md:block tracking-tight"
            >
              {APP_NAME}
            </Link>
            {/* self-stretch: the clipping box spans the full header height, so the
                floating count badges above the nav pills are not cut off. */}
            <div className="flex items-center gap-1 min-w-0 flex-1 self-stretch overflow-hidden">
              <NavLinks role={session.user.role} modules={modules} counts={navCounts} />
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
            <UserMenu
              name={session.user.name ?? ""}
              signOutAction={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            />
          </div>
        </div>
        <div className="hidden md:block border-t">
          <div className="max-w-[1800px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-1.5">
            <Suspense fallback={null}>
              <GlobalSearch size="sm" className="flex items-center w-72" />
            </Suspense>
          </div>
        </div>
      </header>
      {hasRole(session, [UserRole.Admin]) && <UpdateNotification />}
      <main className="flex-1 max-w-[1800px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </main>
      <footer className="border-t py-3">
        <div className="max-w-[1800px] w-full mx-auto px-4 sm:px-6 lg:px-8 text-center text-xs text-muted-foreground">
          <a
            href={RELEASES_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Changelog"
            className="hover:underline"
          >
            {versionLabel(pkg.version)}
          </a>
        </div>
      </footer>
    </div>
  );
}
