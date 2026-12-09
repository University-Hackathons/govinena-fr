"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { markAllSchema, notificationSchema, pageSchema, type Category } from "./schema";

async function send(path: string) {
  const response = await fetch(path, { method: "POST" });
  if (!response.ok) throw new Error(response.status === 404 ? "This notification is no longer available." : "The notification could not be updated. Please retry.");
  return response.json();
}

export function useNotifications({ page = 1, pageSize = 20, unreadOnly = false, category }: { page?: number; pageSize?: number; unreadOnly?: boolean; category?: Category } = {}, refetchInterval: number | false = false) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["notifications", user.id, { page, pageSize, unreadOnly, category }],
    retry: false,
    refetchInterval,
    queryFn: async ({ signal }) => {
      const search = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
      if (unreadOnly) search.set("unread_only", "true");
      if (category) search.set("category", category);
      const response = await fetch(`/api/notifications?${search}`, { signal, cache: "no-store" });
      if (!response.ok) throw new Error(response.status === 503 ? "Notifications are temporarily unavailable." : "Notifications could not be loaded.");
      return pageSchema.parse(await response.json());
    },
  });
}

export function useNotificationActions() {
  const { user } = useAuth();
  const client = useQueryClient();
  const invalidate = () => client.invalidateQueries({ queryKey: ["notifications", user.id] });
  const markRead = useMutation({ mutationFn: async (id: string) => notificationSchema.parse(await send(`/api/notifications/${encodeURIComponent(id)}/read`)), onSettled: invalidate });
  const markAll = useMutation({ mutationFn: async () => markAllSchema.parse(await send("/api/notifications/read-all")), onSettled: invalidate });
  return { markRead, markAll };
}
