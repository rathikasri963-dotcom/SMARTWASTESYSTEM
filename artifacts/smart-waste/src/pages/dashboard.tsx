import { useGetDashboardStats } from "@workspace/api-client-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { formatDistanceToNow } from "date-fns";

const TYPE_COLORS: Record<string, string> = {
  plastic: "#3B82F6",
  paper: "#F59E0B",
  metal: "#6B7280",
  glass: "#10B981",
  organic: "#84CC16",
  mixed: "#EF4444",
};

export default function DashboardPage() {
  const { data: stats, isLoading } = useGetDashboardStats({ query: {} });

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-48" />
          <div className="grid grid-cols-5 gap-4">
            {Array(5).fill(0).map((_, i) => (
              <div key={i} className="h-28 bg-muted rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const statCards = [
    { label: "Total Bins", value: stats?.totalBins ?? 0, color: "text-foreground", bg: "bg-muted/60", icon: "🗑" },
    { label: "Full Bins", value: stats?.fullBins ?? 0, color: "text-red-600", bg: "bg-red-50", icon: "⚠" },
    { label: "Active Bins", value: stats?.activeBins ?? 0, color: "text-primary", bg: "bg-primary/5", icon: "✓" },
    { label: "Pending Collections", value: stats?.pendingCollections ?? 0, color: "text-amber-600", bg: "bg-amber-50", icon: "📅" },
    { label: "Recyclable Rate", value: `${stats?.recyclableRate ?? 0}%`, color: "text-emerald-600", bg: "bg-emerald-50", icon: "♻" },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Real-time overview of waste bin network</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        {statCards.map((card) => (
          <div key={card.label} className={`${card.bg} rounded-xl p-4 border border-border`}>
            <div className="text-2xl mb-1">{card.icon}</div>
            <div className={`text-2xl font-bold ${card.color}`}>{card.value}</div>
            <div className="text-xs text-muted-foreground mt-1">{card.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Bar Chart */}
        <div className="lg:col-span-2 bg-card border border-card-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-foreground mb-4">Bins by Waste Type</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={stats?.wasteByType ?? []} margin={{ top: 4, right: 4, bottom: 4, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="type" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} allowDecimals={false} />
              <Tooltip
                contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: 12 }}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {(stats?.wasteByType ?? []).map((entry) => (
                  <Cell key={entry.type} fill={TYPE_COLORS[entry.type] ?? "#6B7280"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Recent Activity */}
        <div className="bg-card border border-card-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-foreground mb-4">Recent Activity</h2>
          <div className="space-y-3">
            {stats?.recentNotifications && stats.recentNotifications.length > 0 ? (
              stats.recentNotifications.map((n) => (
                <div key={n.id} className="flex gap-3">
                  <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                    n.type === "bin_full" ? "bg-red-500" : n.type === "maintenance" ? "bg-amber-500" : "bg-blue-500"
                  }`} />
                  <div className="min-w-0">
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
    </div>
  );
}
