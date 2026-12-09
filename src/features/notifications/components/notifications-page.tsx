"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { useNotificationActions, useNotifications } from "../hooks";
import { categories, categoryLabels, type Category, type Notification } from "../schema";
import { NotificationContent } from "./notification-item";

const PAGE_SIZE = 20;

export function NotificationsPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [category, setCategory] = useState<Category | "">("");
  const query = useNotifications({ page, pageSize: PAGE_SIZE, unreadOnly, category: category || undefined }, 30000);
  const { markRead, markAll } = useNotificationActions();
  const filtered = unreadOnly || !!category;

  async function open(notification: Notification) {
    if (!notification.read) {
      try { await markRead.mutateAsync(notification.id); } catch { /* Opening the resource still works. */ }
    }
    router.push(notification.link);
  }

  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">Notifications</h1>
        <p className="text-sm text-muted-foreground">Alerts about your recommendations, monitored batches and selling deadlines. Choose which alerts you receive in <Link href="/settings" className="underline">Settings</Link>.</p>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div role="group" aria-label="Read status" className="flex rounded-md border p-0.5">
            {[false, true].map((value) => (
              <Button key={String(value)} size="sm" variant={unreadOnly === value ? "secondary" : "ghost"} aria-pressed={unreadOnly === value} onClick={() => { setUnreadOnly(value); setPage(1); }}>{value ? "Unread" : "All"}</Button>
            ))}
          </div>
          <label className="grid gap-1 text-sm">
            <span className="text-muted-foreground">Category</span>
            <NativeSelect value={category} onChange={(event) => { setCategory(event.target.value as Category | ""); setPage(1); }}>
              <option value="">All categories</option>
              {categories.map((value) => <option key={value} value={value}>{categoryLabels[value]}</option>)}
            </NativeSelect>
          </label>
        </div>
        <Button variant="outline" disabled={!query.data?.unread_count || markAll.isPending} onClick={() => { markAll.mutate(undefined, { onSuccess: (result) => { toast.success(`${result.updated} notification${result.updated === 1 ? "" : "s"} marked read.`); }, onError: (error) => { toast.error(error.message); } }); }}>Mark all read</Button>
      </div>
      {query.isPending ? (
        <LoadingState label="Loading notifications…" />
      ) : query.isError ? (
        <ErrorState title="Notifications unavailable" description={query.error.message} onRetry={() => { void query.refetch(); }} />
      ) : !query.data.items.length ? (
        <EmptyState title={filtered ? "No matching notifications" : "No notifications yet"} description={filtered ? "Try another filter." : "You'll be alerted when a recommendation is ready, a better market is found, a selling deadline approaches or monitoring ends."} />
      ) : (
        <>
          <p className="text-sm text-muted-foreground" role="status">{query.data.unread_count} unread · {query.data.total} shown by this filter</p>
          <ul className="divide-y rounded-lg border" aria-label="Notifications">
            {query.data.items.map((notification) => (
              <li key={notification.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
                <NotificationContent notification={notification} />
                <div className="flex shrink-0 gap-2 pl-5 sm:pl-0">
                  <Button size="sm" onClick={() => { void open(notification); }}>Open</Button>
                  {!notification.read && <Button size="sm" variant="outline" disabled={markRead.isPending} onClick={() => { markRead.mutate(notification.id, { onError: (error) => { toast.error(error.message); } }); }}>Mark read</Button>}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <nav aria-label="Notification pages" className="flex items-center justify-between gap-3">
        <Button variant="outline" disabled={page === 1 || query.isFetching} onClick={() => setPage((old) => old - 1)}>Previous</Button>
        <span className="text-sm">Page {page}</span>
        <Button variant="outline" disabled={!query.data || page * PAGE_SIZE >= query.data.total || query.isFetching} onClick={() => setPage((old) => old + 1)}>Next</Button>
      </nav>
    </article>
  );
}
