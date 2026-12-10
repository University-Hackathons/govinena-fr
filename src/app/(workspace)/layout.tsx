import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { LoadingState } from "@/components/states/loading-state";
import { AuthProvider } from "@/context/AuthContext";
import { requireProfile } from "@/lib/auth/profile";
import { LocaleProvider } from "@/components/providers/locale-provider";
import { messagesFor } from "@/i18n/messages";
import { resolveLocale } from "@/i18n/request";

// Private farmer pages are never indexed.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// Entering the workspace must wait for verified identity. Allow this ancestor
// to block while Next.js continues validating navigation between its pages.
export const instant = false;

async function VerifiedWorkspace({ children }: { children: ReactNode }) {
  const user = await requireProfile();
  const locale = await resolveLocale();
  return (
    <AuthProvider user={user}>
      <LocaleProvider locale={locale} messages={messagesFor(locale)}>
        <WorkspaceShell>{children}</WorkspaceShell>
      </LocaleProvider>
    </AuthProvider>
  );
}

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<LoadingState label="Loading your account…" className="min-h-screen" />}>
      <VerifiedWorkspace>{children}</VerifiedWorkspace>
    </Suspense>
  );
}
