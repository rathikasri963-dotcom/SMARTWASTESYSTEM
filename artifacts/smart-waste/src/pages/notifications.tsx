import { useQueryClient } from "@tanstack/react-query";
import {
  useGetNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
  getGetNotificationsQueryKey,
} from "@workspace/api-client-react";
import { formatDistanceToNow } from "date-fns";

function TypeIcon({ type }: { type: string }) {
  if (type === "bin_full") return (
    <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
      <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
      </svg>
    </div>
  );
  if (type === "maintenance") return (
    <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
      <svg className="w-4 h-4 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    </div>
  );
  return (
    <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
      <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
      </svg>
    </div>
  );
}

export default function NotificationsPage() {
  const queryClient = useQueryClient();

  const { data: notifications = [], isLoading } = useGetNotifications({
    query: {
      queryKey: getGetNotificationsQueryKey(),
      refetchInterval: 20_000,
    },
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getGetNotificationsQueryKey() });
  const markRead = useMarkNotificationRead({ mutation: { onSuccess: () => invalidate() } });
  const markAllRead = useMarkAllNotificationsRead({ mutation: { onSuccess: () => invalidate() } });

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const byType: Record<string, number> = {};
  for (const n of notifications) byType[n.type] = (byType[n.type] ?? 0) + 1;

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground">Notifications</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {unreadCount > 0 ? `${unreadCount} unread · ` : "All read · "}{notifications.length} total
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={() => markAllRead.mutate()}
            disabled={markAllRead.isPending}
            className="text-sm px-4 py-2 border border-border rounded-lg text-foreground hover:bg-muted transition-colors disabled:opacity-60"
          >
            Mark All as Read
          </button>
        )}
      </div>

      {/* Summary chips */}
      {notifications.length > 0 && (
        <div className="flex gap-2 mb-4 flex-wrap">
          {byType["bin_full"] && (
            <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-1.5 rounded-full">
              <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
              {byType["bin_full"]} bin full alert{byType["bin_full"] > 1 ? "s" : ""}
            </div>
          )}
          {byType["collection"] && (
            <div className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 text-blue-700 text-xs px-3 py-1.5 rounded-full">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
              {byType["collection"]} collection{byType["collection"] > 1 ? "s" : ""}
            </div>
          )}
          {byType["maintenance"] && (
            <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 text-amber-700 text-xs px-3 py-1.5 rounded-full">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              {byType["maintenance"]} maintenance
            </div>
          )}
        </div>
      )}

      <div className="space-y-2">
        {isLoading ? (
          Array(5).fill(0).map((_, i) => <div key={i} className="h-20 bg-muted rounded-xl animate-pulse" />)
        ) : notifications.length > 0 ? (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`flex items-start gap-3 p-4 rounded-xl border transition-all ${
                n.isRead
                  ? "bg-card border-card-border opacity-60"
                  : "bg-card border-card-border shadow-sm"
              }`}
            >
              <TypeIcon type={n.type} />
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    {n.binName && (
                      <p className="text-xs font-semibold text-primary truncate">{n.binName}</p>
                    )}
                    <p className="text-sm text-foreground leading-snug mt-0.5">{n.message}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                    </p>
                  </div>
                  {!n.isRead && (
                    <button
                      onClick={() => markRead.mutate({ id: n.id })}
                      className="text-xs text-primary hover:underline flex-shrink-0 mt-0.5"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
              {!n.isRead && <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-2" />}
            </div>
          ))
        ) : (
          <div className="text-center py-16 text-muted-foreground">
            <svg className="w-12 h-12 mx-auto mb-3 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            <p className="text-sm">No notifications yet</p>
          </div>
        )}
      </div>
    </div>
  );
}
