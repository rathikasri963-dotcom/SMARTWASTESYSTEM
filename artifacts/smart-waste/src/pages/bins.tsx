import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetBins,
  useCreateBin,
  useUpdateBin,
  useDeleteBin,
  useSimulateFillLevel,
  getGetBinsQueryKey,
} from "@workspace/api-client-react";
import type { GetBinsResponseItem } from "@workspace/api-client-react";

const WASTE_TYPES = ["plastic", "paper", "metal", "glass", "organic", "mixed"];
const CATEGORIES = ["biodegradable", "non-biodegradable", "recyclable"] as const;
const STATUSES = ["active", "full", "maintenance"];

// Category visual config
const CATEGORY_CONFIG = {
  biodegradable: {
    label: "Biodegradable",
    badge: "bg-green-100 text-green-800 border-green-300",
    icon: "🌿",
    desc: "Breaks down naturally (food, garden waste)",
    cardBg: "bg-green-50 border-green-200",
    bar: "bg-green-500",
  },
  "non-biodegradable": {
    label: "Non-Biodegradable",
    badge: "bg-red-100 text-red-800 border-red-300",
    icon: "⚠️",
    desc: "Does not break down naturally (mixed waste)",
    cardBg: "bg-red-50 border-red-200",
    bar: "bg-red-500",
  },
  recyclable: {
    label: "Recyclable",
    badge: "bg-blue-100 text-blue-800 border-blue-300",
    icon: "♻️",
    desc: "Can be processed and reused (plastic, paper, metal, glass)",
    cardBg: "bg-blue-50 border-blue-200",
    bar: "bg-blue-500",
  },
} as const;

const TYPE_COLORS: Record<string, string> = {
  plastic: "bg-blue-100 text-blue-700 border-blue-200",
  paper: "bg-amber-100 text-amber-700 border-amber-200",
  metal: "bg-gray-100 text-gray-700 border-gray-200",
  glass: "bg-emerald-100 text-emerald-700 border-emerald-200",
  organic: "bg-lime-100 text-lime-700 border-lime-200",
  mixed: "bg-red-100 text-red-700 border-red-200",
};

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-100 text-green-700 border-green-200",
  full: "bg-red-100 text-red-700 border-red-200",
  maintenance: "bg-amber-100 text-amber-700 border-amber-200",
};

// Default category by waste type
function defaultCategoryForType(type: string): string {
  if (type === "organic") return "biodegradable";
  if (type === "mixed") return "non-biodegradable";
  return "recyclable";
}

interface BinForm {
  name: string; type: string; category: string; status: string;
  fillLevel: number; address: string; lat: number; lng: number;
}
const defaultForm: BinForm = {
  name: "", type: "plastic", category: "recyclable", status: "active",
  fillLevel: 0, address: "", lat: 13.0827, lng: 80.2707,
};

function FillBar({ level, category }: { level: number; category: string }) {
  const cfg = CATEGORY_CONFIG[category as keyof typeof CATEGORY_CONFIG];
  const fillColor = level >= 90 ? "bg-red-500" : level >= 60 ? "bg-amber-500" : (cfg?.bar ?? "bg-green-500");
  const textColor = level >= 90 ? "text-red-600" : level >= 60 ? "text-amber-600" : "text-green-600";
  return (
    <div className="flex items-center gap-2">
      <div className="w-20 h-2.5 bg-muted rounded-full overflow-hidden flex-shrink-0">
        <div className={`h-full ${fillColor} rounded-full transition-all duration-700`} style={{ width: `${level}%` }} />
      </div>
      <span className={`text-xs font-bold tabular-nums ${textColor}`}>{level}%</span>
    </div>
  );
}

type ViewMode = "table" | "cards";

export default function BinsPage() {
  const queryClient = useQueryClient();
  const [filterType, setFilterType] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [showDialog, setShowDialog] = useState(false);
  const [editBin, setEditBin] = useState<GetBinsResponseItem | null>(null);
  const [form, setForm] = useState<BinForm>(defaultForm);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const params: Record<string, string> = {};
  if (filterType) params.type = filterType;
  if (filterStatus) params.status = filterStatus;
  if (filterCategory) params.category = filterCategory;

  const { data: allBins = [], isLoading } = useGetBins(params as any, {
    query: {
      queryKey: getGetBinsQueryKey(params as any),
      refetchInterval: 20_000,
    },
  });

  const bins = search
    ? allBins.filter((b) =>
        b.name.toLowerCase().includes(search.toLowerCase()) ||
        b.address.toLowerCase().includes(search.toLowerCase())
      )
    : allBins;

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getGetBinsQueryKey() });

  const createBin = useCreateBin({ mutation: { onSuccess: () => { invalidate(); closeDialog(); } } });
  const updateBin = useUpdateBin({ mutation: { onSuccess: () => { invalidate(); closeDialog(); } } });
  const deleteBin = useDeleteBin({ mutation: { onSuccess: () => { invalidate(); setDeleteId(null); } } });
  const simulate = useSimulateFillLevel({ mutation: { onSuccess: () => invalidate() } });

  const openAdd = () => { setEditBin(null); setForm(defaultForm); setShowDialog(true); };
  const openEdit = (bin: GetBinsResponseItem) => {
    setEditBin(bin);
    setForm({
      name: bin.name, type: bin.type, category: bin.category,
      status: bin.status, fillLevel: bin.fillLevel,
      address: bin.address, lat: bin.lat, lng: bin.lng,
    });
    setShowDialog(true);
  };
  const closeDialog = () => { setShowDialog(false); setEditBin(null); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = { ...form, fillLevel: Number(form.fillLevel), lat: Number(form.lat), lng: Number(form.lng) } as any;
    if (editBin) updateBin.mutate({ id: editBin.id, data });
    else createBin.mutate({ data });
  };

  // Summary by category
  const catCounts = { biodegradable: 0, "non-biodegradable": 0, recyclable: 0 };
  for (const b of allBins) {
    const c = b.category as keyof typeof catCounts;
    if (c in catCounts) catCounts[c]++;
  }
  const fullCount = allBins.filter((b) => b.status === "full").length;
  const avgFill = allBins.length > 0 ? Math.round(allBins.reduce((s, b) => s + b.fillLevel, 0) / allBins.length) : 0;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-foreground">Bins Management</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {allBins.length} bins · {fullCount} full · avg {avgFill}% fill
          </p>
        </div>
        <button onClick={openAdd} className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Add Bin
        </button>
      </div>

      {/* Category summary cards */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        {(Object.entries(CATEGORY_CONFIG) as [keyof typeof CATEGORY_CONFIG, typeof CATEGORY_CONFIG[keyof typeof CATEGORY_CONFIG]][]).map(([key, cfg]) => (
          <button
            key={key}
            onClick={() => setFilterCategory(filterCategory === key ? "" : key)}
            className={`${cfg.cardBg} border rounded-xl p-4 text-left transition-all ${filterCategory === key ? "ring-2 ring-primary" : "hover:shadow-sm"}`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-lg">{cfg.icon}</span>
              <span className="text-2xl font-bold text-foreground tabular-nums">{catCounts[key]}</span>
            </div>
            <p className="text-xs font-semibold text-foreground">{cfg.label}</p>
            <p className="text-xs text-muted-foreground leading-tight mt-0.5">{cfg.desc}</p>
          </button>
        ))}
      </div>

      {/* Filters + view toggle */}
      <div className="flex flex-wrap gap-2 mb-4 items-center">
        <input
          type="search"
          placeholder="Search name or address..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="text-sm border border-input rounded-lg px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-ring w-52"
        />
        <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="text-sm border border-input rounded-lg px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_CONFIG[c].label}</option>)}
        </select>
        <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="text-sm border border-input rounded-lg px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">All Types</option>
          {WASTE_TYPES.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="text-sm border border-input rounded-lg px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
        </select>
        {(filterType || filterStatus || filterCategory || search) && (
          <button onClick={() => { setFilterType(""); setFilterStatus(""); setFilterCategory(""); setSearch(""); }} className="text-sm text-muted-foreground hover:text-foreground px-2">
            Clear
          </button>
        )}
        <div className="ml-auto flex rounded-lg border border-input overflow-hidden">
          <button onClick={() => setViewMode("table")} className={`px-3 py-1.5 text-xs ${viewMode === "table" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}>
            Table
          </button>
          <button onClick={() => setViewMode("cards")} className={`px-3 py-1.5 text-xs ${viewMode === "cards" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}>
            Cards
          </button>
        </div>
      </div>

      {/* Table view */}
      {viewMode === "table" && (
        <div className="bg-card border border-card-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Bin Name</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Category</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Type</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Fill Level</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Address</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  Array(8).fill(0).map((_, i) => (
                    <tr key={i} className="border-b border-border">
                      <td colSpan={7} className="px-4 py-3"><div className="h-4 bg-muted rounded animate-pulse" /></td>
                    </tr>
                  ))
                ) : bins.length > 0 ? (
                  bins.map((bin) => {
                    const cat = CATEGORY_CONFIG[bin.category as keyof typeof CATEGORY_CONFIG];
                    return (
                      <tr key={bin.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">{bin.name}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${cat?.badge ?? ""}`}>
                            {cat?.icon} {cat?.label ?? bin.category}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${TYPE_COLORS[bin.type] ?? ""}`}>
                            {bin.type}
                          </span>
                        </td>
                        <td className="px-4 py-3"><FillBar level={bin.fillLevel} category={bin.category} /></td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_COLORS[bin.status] ?? ""}`}>
                            {bin.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground text-xs max-w-[180px] truncate">{bin.address}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <button onClick={() => simulate.mutate({ id: bin.id })} className="text-xs px-2 py-1 bg-muted hover:bg-muted/80 rounded" title="Simulate IoT fill">+Fill</button>
                            <button onClick={() => openEdit(bin)} className="text-xs px-2 py-1 bg-primary/10 hover:bg-primary/20 rounded text-primary">Edit</button>
                            <button onClick={() => setDeleteId(bin.id)} className="text-xs px-2 py-1 bg-destructive/10 hover:bg-destructive/20 rounded text-destructive">Del</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground text-sm">No bins found</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {bins.length > 0 && (
            <div className="px-4 py-2 border-t border-border bg-muted/20 text-xs text-muted-foreground">
              {bins.length} bin{bins.length !== 1 ? "s" : ""} · auto-refreshes every 20s
            </div>
          )}
        </div>
      )}

      {/* Card view */}
      {viewMode === "cards" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {isLoading ? (
            Array(6).fill(0).map((_, i) => <div key={i} className="h-48 bg-muted rounded-xl animate-pulse" />)
          ) : bins.length > 0 ? (
            bins.map((bin) => {
              const cat = CATEGORY_CONFIG[bin.category as keyof typeof CATEGORY_CONFIG];
              const fillColor = bin.fillLevel >= 90 ? "bg-red-500" : bin.fillLevel >= 60 ? "bg-amber-500" : (cat?.bar ?? "bg-green-500");
              const fillText = bin.fillLevel >= 90 ? "text-red-600" : bin.fillLevel >= 60 ? "text-amber-600" : "text-green-600";
              return (
                <div key={bin.id} className={`${cat?.cardBg ?? "bg-card"} border rounded-xl p-4`}>
                  <div className="flex items-start justify-between mb-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground text-sm leading-tight truncate">{bin.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">{bin.address}</p>
                    </div>
                    <span className={`ml-2 flex-shrink-0 text-xs px-2 py-0.5 rounded-full border font-medium ${STATUS_COLORS[bin.status]}`}>{bin.status}</span>
                  </div>

                  {/* Category badge */}
                  <div className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border ${cat?.badge ?? ""} mb-3`}>
                    {cat?.icon} {cat?.label}
                  </div>

                  {/* Fill level */}
                  <div className="mb-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-muted-foreground">Fill Level</span>
                      <span className={`text-sm font-bold tabular-nums ${fillText}`}>{bin.fillLevel}%</span>
                    </div>
                    <div className="w-full h-3 bg-white/60 rounded-full overflow-hidden border border-white/40">
                      <div className={`h-full ${fillColor} rounded-full transition-all duration-700`} style={{ width: `${bin.fillLevel}%` }} />
                    </div>
                  </div>

                  {/* Type badge */}
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${TYPE_COLORS[bin.type] ?? ""}`}>{bin.type}</span>
                    <div className="flex gap-1">
                      <button onClick={() => simulate.mutate({ id: bin.id })} className="text-xs px-2 py-1 bg-white/60 hover:bg-white/80 rounded border border-white/40">+Fill</button>
                      <button onClick={() => openEdit(bin)} className="text-xs px-2 py-1 bg-primary/10 hover:bg-primary/20 rounded text-primary">Edit</button>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-3 text-center py-12 text-muted-foreground text-sm">No bins found</div>
          )}
        </div>
      )}

      {/* Add/Edit Dialog */}
      {showDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="font-semibold text-foreground">{editBin ? "Edit Bin" : "Add New Bin"}</h2>
              <button onClick={closeDialog} className="text-muted-foreground hover:text-foreground">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {[
                { label: "Bin Name", key: "name", type: "text", required: true },
                { label: "Address", key: "address", type: "text", required: true },
                { label: "Fill Level (0–100)", key: "fillLevel", type: "number", required: true },
                { label: "Latitude", key: "lat", type: "number", required: true },
                { label: "Longitude", key: "lng", type: "number", required: true },
              ].map(({ label, key, type, required }) => (
                <div key={key}>
                  <label className="block text-xs font-medium text-foreground mb-1">{label}</label>
                  <input type={type} value={(form as any)[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} required={required}
                    step={key === "lat" || key === "lng" ? "0.0001" : undefined}
                    className="w-full px-3 py-2 border border-input rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
                </div>
              ))}

              {/* Waste Type */}
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Waste Type</label>
                <select value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value, category: defaultCategoryForType(e.target.value) }))}
                  className="w-full px-3 py-2 border border-input rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring">
                  {WASTE_TYPES.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                </select>
              </div>

              {/* Category — 3 big buttons */}
              <div>
                <label className="block text-xs font-medium text-foreground mb-2">Waste Category</label>
                <div className="grid grid-cols-3 gap-2">
                  {CATEGORIES.map((c) => {
                    const cfg = CATEGORY_CONFIG[c];
                    return (
                      <button key={c} type="button"
                        onClick={() => setForm((f) => ({ ...f, category: c }))}
                        className={`flex flex-col items-center gap-1 py-2.5 px-1 rounded-lg border-2 text-center transition-all ${form.category === c ? "border-primary bg-primary/5" : "border-input bg-background hover:border-primary/40"}`}>
                        <span className="text-lg">{cfg.icon}</span>
                        <span className="text-xs font-medium leading-tight">{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  className="w-full px-3 py-2 border border-input rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring">
                  {STATUSES.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={closeDialog} className="flex-1 py-2 border border-border rounded-lg text-sm text-foreground hover:bg-muted">Cancel</button>
                <button type="submit" disabled={createBin.isPending || updateBin.isPending}
                  className="flex-1 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-60">
                  {editBin ? "Save Changes" : "Add Bin"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteId !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-sm p-6">
            <h2 className="font-semibold text-foreground mb-2">Delete Bin</h2>
            <p className="text-sm text-muted-foreground mb-6">This cannot be undone.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteId(null)} className="flex-1 py-2 border border-border rounded-lg text-sm hover:bg-muted">Cancel</button>
              <button onClick={() => deleteBin.mutate({ id: deleteId })} disabled={deleteBin.isPending}
                className="flex-1 py-2 bg-destructive text-destructive-foreground rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-60">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
