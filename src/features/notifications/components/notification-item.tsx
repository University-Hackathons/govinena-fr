"use client";

import { useFormatter, useNow, useTranslations } from "next-intl";
import { useFormat } from "@/i18n/use-format";
import { cn } from "@/lib/utils";
import { type Notification } from "../schema";

const tone: Record<Notification["severity"], string> = {
  info: "bg-sky-500",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  critical: "bg-destructive",
};

/** Shared content: category, time, title and message, with an unread marker. */
export function NotificationContent({ notification, compact = false }: { notification: Notification; compact?: boolean }) {
  const t = useTranslations("notifications"); const tc = useTranslations("common"); const formatter = useFormatter(); const format = useFormat(); const now = useNow({ updateInterval: 60000 });
  return (
    <div className="flex min-w-0 flex-1 gap-3 text-left">
      <span aria-hidden="true" className={cn("mt-1.5 size-2 shrink-0 rounded-full", notification.read ? "bg-transparent ring-1 ring-border" : tone[notification.severity])} />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span>{t(`category.${notification.category}`)}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={notification.created_at} title={`${format.date(notification.created_at)} ${tc("sriLankaTime")}`}>{formatter.relativeTime(new Date(notification.created_at), now)}</time>
          {!notification.read && <span className="sr-only">{t("unreadMarker")}</span>}
        </p>
        <p className={cn("text-sm", !notification.read && "font-semibold")}>{notification.title}</p>
        <p className={cn("text-sm text-muted-foreground", compact && "line-clamp-2")}>{notification.message}</p>
      </div>
    </div>
  );
}
