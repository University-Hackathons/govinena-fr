"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useNotificationActions, useNotifications } from "../hooks";
import { badgeText, type Notification } from "../schema";
import { NotificationContent } from "./notification-item";
import { useTranslations } from "next-intl";

export function NotificationBell() {
  const router = useRouter();
  const query = useNotifications({ pageSize: 8 }, 30000);
  const { markRead, markAll } = useNotificationActions();
  const unread = query.data?.unread_count ?? 0;
  const t = useTranslations("notifications"); const tc = useTranslations("common");

  async function open(notification: Notification) {
    if (!notification.read) {
      try { await markRead.mutateAsync(notification.id); } catch { /* Navigation still proceeds; the item stays unread. */ }
    }
    router.push(notification.link);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="relative" aria-label={unread ? t("unreadLabel", { count: unread }) : t("title")} />}>
        <Bell aria-hidden="true" />
        {unread > 0 && <span data-testid="unread-badge" aria-hidden="true" className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-none font-semibold text-white">{badgeText(unread)}</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-2rem))]">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between gap-2">
            <span>{t("title")}</span>
            {unread > 0 && <span className="text-xs font-normal text-muted-foreground">{t("unread", { count: unread })}</span>}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {query.isPending ? (
          <p className="px-2 py-3 text-sm text-muted-foreground" role="status">{t("loading")}</p>
        ) : query.isError ? (
          <div className="space-y-2 px-2 py-3"><p className="text-sm text-destructive">{query.error.message}</p><Button size="sm" variant="outline" onClick={() => { void query.refetch(); }}>{tc("retry")}</Button></div>
        ) : !query.data.items.length ? (
          <p className="px-2 py-4 text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <DropdownMenuGroup className="max-h-96 overflow-y-auto">
            {query.data.items.map((notification) => (
              <DropdownMenuItem key={notification.id} className="items-start py-2 whitespace-normal" onClick={() => { void open(notification); }}>
                <NotificationContent notification={notification} compact />
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        )}
        <DropdownMenuSeparator />
        <div className="flex items-center justify-between gap-2 p-1">
          <Button size="sm" variant="ghost" disabled={!unread || markAll.isPending} onClick={() => { markAll.mutate(undefined, { onError: (error) => { toast.error(error.message); } }); }}>{t("markAll")}</Button>
          <Button size="sm" variant="link" asChild><Link href="/notifications">{tc("viewAll")}</Link></Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
