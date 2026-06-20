import { useGetDashboardStats, getGetDashboardStatsQueryKey } from "@workspace/api-client-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { formatDistanceToNow } from "date-fns";
import { useEffect, useState } from "react";

const TYPE_COLORS: Record<string, string> = {
  plastic: "#3B82F6",
  paper: "#F59E0B",
  metal: "#6B7280",
  glass: "#10B981",
  organic: "#84CC16",
  mixed: "#EF4444",
};

function LiveDot() {
  const [pulse, setPulse] = useState(false);
  useEffect(() => {
    const id = setInterval(() => setPulse((p) => !p), 2000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="relative inline-flex h-2.5 w-2.5">
      <span className={`absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75 ${pulse ? "animate-ping" : ""}`} />
      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500" />
    </span>
  );
}

export default function DashboardPage() {
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const { data: stats, isLoading, dataUpdatedAt } = useGetDashboardStats({
    query: {
      queryKey: getGetDashboardStatsQueryKey(),
      refetchInterval: 20_000, // auto-refresh every 20s matching simulator
    },
  });

  useEffect(() => {
    if (dataUpdatedAt) setLastRefresh(new Date(dataUpdatedAt));
  }, [dataUpdatedAt]);

  if (isLoading) {
    return (
      <div className="p-8 space-y-4">
        <div className="h-8 bg-muted rounded w-48 animate-pulse" />
        <div className="grid grid-cols-5 gap-4">
          {Array(5).fill(0).map((_, i) => <div key={i} className="h-28 bg-muted rounded-xl animate-pulse" />)}
        </div>
      </div>
    );
  }

  const statCards = [
    {
      label: "Total Bins",
      value: stats?.totalBins ?? 0,
      color: "text-foreground",
      bg: "bg-slate-50 border-slate-200",
      icon: (
        <svg className="w-5 h-5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      ),
    },
    {
      label: "Full Bins",
      value: stats?.fullBins ?? 0,
      color: "text-red-600",
      bg: "bg-red-50 border-red-200",
      icon: (
        <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
        </svg>
      ),
    },
    {
      label: "Active Bins",
      value: stats?.activeBins ?? 0,
      color: "text-emerald-600",
      bg: "bg-emerald-50 border-emerald-200",
      icon: (
        <svg className="w-5 h-5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      label: "Pending Collections",
      value: stats?.pendingCollections ?? 0,
      color: "text-amber-600",
      bg: "bg-amber-50 border-amber-200",
      icon: (
        <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <rect x="3" y="4" width="18" height="18" rx="2" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      ),
    },
    {
      label: "Recyclable Rate",
      value: `${stats?.recyclableRate ?? 0}%`,
      color: "text-blue-600",
      bg: "bg-blue-50 border-blue-200",
      icon: (
        <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      ),
    },
  ];

  const fillHigh = (stats?.wasteByType ?? []).filter((_, i, a) => true);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Real-time IoT waste bin network — Tamil Nadu</p>
        </div>
        <div className="flex items-center gap-2 bg-card border border-border rounded-lg px-3 py-2">
          <LiveDot />
          <span className="text-xs text-muted-foreground">
            Live · updated {formatDistanceToNow(lastRefresh, { addSuffix: true })}
          </span>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        {statCards.map((card) => (
          <div key={card.label} className={`${card.bg} rounded-xl p-4 border`}>
            <div className="flex items-center justify-between mb-2">
              {card.icon}
            </div>
            <div className={`text-2xl font-bold ${card.color} tabular-nums`}>{card.value}</div>
            <div className="text-xs text-muted-foreground mt-1 leading-tight">{card.label}</div>
          </div>
        ))}
      </div>

      {/* Fill level warning bar */}
      {(stats?.fullBins ?? 0) > 0 && (
        <div className="mb-4 flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
          <svg className="w-4 h-4 text-red-500 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
          <p className="text-sm text-red-700">
            <strong>{stats?.fullBins}</strong> bin{stats!.fullBins > 1 ? "s" : ""} at full capacity — immediate collection required.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Bar Chart */}
        <div className="lg:col-span-2 bg-card border border-card-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-foreground">Bins by Waste Type</h2>
            <span className="text-xs text-muted-foreground">{stats?.totalBins ?? 0} total</span>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={stats?.wasteByType ?? []} margin={{ top: 4, right: 4, bottom: 4, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                dataKey="type"
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                tickFormatter={(v) => v.charAt(0).toUpperCase() + v.slice(1)}
              />
              <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                  fontSize: 12,
                }}
                formatter={(val, name) => [val, "Bins"]}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {(stats?.wasteByType ?? []).map((entry) => (
                  <Cell key={entry.type} fill={TYPE_COLORS[entry.type] ?? "#6B7280"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>

          {/* Legend */}
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3">
            {(stats?.wasteByType ?? []).map((entry) => (
              <div key={entry.type} className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: TYPE_COLORS[entry.type] ?? "#6B7280" }} />
                <span className="text-xs text-muted-foreground capitalize">{entry.type} ({entry.count})</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-card border border-card-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-foreground">Recent Activity</h2>
            <LiveDot />
          </div>
          <div className="space-y-3">
            {stats?.recentNotifications && stats.recentNotifications.length > 0 ? (
              stats.recentNotifications.map((n) => (
                <div key={n.id} className="flex gap-3">
                  <div
                    className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                      n.type === "bin_full" ? "bg-red-500" : n.type === "maintenance" ? "bg-amber-500" : "bg-blue-500"
                    }`}
                  />
                  <div className="min-w-0">
                    {n.binName && <p className="text-xs font-medium text-primary truncate">{n.binName}</p>}
                    <p className="text-xs text-foreground leading-snug">{n.message}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-muted-foreground">No recent activity</p>
            )}
          </div>
        </div>
      </div>

      {/* District breakdown */}
      <div className="mt-4 bg-card border border-card-border rounded-xl p-5">
        <h2 className="text-sm font-semibold text-foreground mb-3">Network Coverage</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          {[
            { district: "Chennai", color: "bg-blue-500" },
            { district: "Erode", color: "bg-emerald-500" },
            { district: "Coimbatore", color: "bg-amber-500" },
            { district: "Madurai", color: "bg-purple-500" },
            { district: "Salem", color: "bg-rose-500" },
            { district: "Trichy/Karur", color: "bg-cyan-500" },
          ].map(({ district, color }) => (
            <div key={district} className="flex items-center gap-2 text-xs text-muted-foreground">
              <div className={`w-2 h-2 rounded-full ${color} flex-shrink-0`} />
              {district}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
