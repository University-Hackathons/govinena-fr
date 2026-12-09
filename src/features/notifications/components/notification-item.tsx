import { formatDistanceToNow } from "date-fns";
import { formatBatchDate } from "@/features/produce/schema";
import { cn } from "@/lib/utils";
import { categoryLabels, type Notification } from "../schema";

const tone: Record<Notification["severity"], string> = {
  info: "bg-sky-500",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  critical: "bg-destructive",
};

/** Shared content: category, time, title and message, with an unread marker. */
export function NotificationContent({ notification, compact = false }: { notification: Notification; compact?: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 gap-3 text-left">
      <span aria-hidden="true" className={cn("mt-1.5 size-2 shrink-0 rounded-full", notification.read ? "bg-transparent ring-1 ring-border" : tone[notification.severity])} />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span>{categoryLabels[notification.category]}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={notification.created_at} title={`${formatBatchDate(notification.created_at)} (Sri Lanka time)`}>{formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}</time>
          {!notification.read && <span className="sr-only">Unread</span>}
        </p>
        <p className={cn("text-sm", !notification.read && "font-semibold")}>{notification.title}</p>
        <p className={cn("text-sm text-muted-foreground", compact && "line-clamp-2")}>{notification.message}</p>
      </div>
    </div>
  );
}
