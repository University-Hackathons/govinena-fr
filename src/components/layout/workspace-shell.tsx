"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { navigation } from "@/config/navigation";
import { useTranslations } from "next-intl";
import { LanguageSelector } from "@/features/localization/language-selector";

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const t = useTranslations();
  const current = navigation.find((item) => item.href === pathname);
  const title = current
    ? t(`nav.${current.key}`)
    : pathname === "/notifications"
      ? t("nav.notifications")
      : t("shell.workspace");
  return (
    <SidebarProvider>
      <a
        href="#workspace-content"
        className="sr-only fixed top-4 left-4 z-50 rounded-md bg-background p-3 focus:not-sr-only"
      >
        {t("shell.skipToContent")}
      </a>
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b bg-background/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <SidebarTrigger />
            <Separator orientation="vertical" className="h-4" />
            <span className="truncate text-sm font-medium">{title}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Badge variant="outline" className="hidden lg:inline-flex">
              {t("shell.previewData")}
            </Badge>
            <LanguageSelector />
            <ThemeToggle />
            <NotificationBell />
          </div>
        </header>
        <main
          id="workspace-content"
          className="mx-auto w-full max-w-7xl space-y-8 p-4 sm:p-8"
        >
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
