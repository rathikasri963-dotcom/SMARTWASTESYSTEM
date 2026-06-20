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

const CATEGORY_CFG = {
  biodegradable:       { label: "Biodegradable",       icon: "🌿", badge: "bg-green-100 text-green-800 border-green-300", bar: "bg-green-500", light: "bg-green-50" },
  "non-biodegradable": { label: "Non-Biodegradable",   icon: "⚠️", badge: "bg-red-100 text-red-800 border-red-300",   bar: "bg-red-500",   light: "bg-red-50"   },
  recyclable:          { label: "Recyclable",           icon: "♻️", badge: "bg-blue-100 text-blue-800 border-blue-300", bar: "bg-blue-500",  light: "bg-blue-50"  },
} as const;

const TYPE_COLORS: Record<string, string> = {
  plastic: "bg-blue-100 text-blue-700 border-blue-200",
  paper:   "bg-amber-100 text-amber-700 border-amber-200",
  metal:   "bg-gray-100 text-gray-700 border-gray-200",
  glass:   "bg-emerald-100 text-emerald-700 border-emerald-200",
  organic: "bg-lime-100 text-lime-700 border-lime-200",
  mixed:   "bg-red-100 text-red-700 border-red-200",
};

const STATUS_COLORS: Record<string, string> = {
  active:      "bg-green-100 text-green-700 border-green-200",
  full:        "bg-red-100 text-red-700 border-red-200",
  maintenance: "bg-amber-100 text-amber-700 border-amber-200",
};

function fillColor(pct: number, base: string) {
  if (pct >= 90) return "bg-red-500";
  if (pct >= 60) return "bg-amber-500";
  return base;
}
function fillText(pct: number) {
  if (pct >= 90) return "text-red-600 font-bold";
  if (pct >= 60) return "text-amber-600 font-semibold";
  return "text-green-600 font-semibold";
}

// The core 3-compartment fill display used everywhere
function ThreeFillBars({ recyclableFill, biodegradableFill, nonBiodegradableFill, compact = false }: {
  recyclableFill: number; biodegradableFill: number; nonBiodegradableFill: number; compact?: boolean;
}) {
  const bars = [
    { key: "recyclable",       label: "Recyclable",         icon: "♻️", pct: recyclableFill,       base: "bg-blue-500"  },
    { key: "biodegradable",    label: "Biodegradable",       icon: "🌿", pct: biodegradableFill,    base: "bg-green-500" },
    { key: "non-biodegradable",label: "Non-Biodegradable",   icon: "⚠️", pct: nonBiodegradableFill, base: "bg-red-500"   },
  ];

  if (compact) {
    return (
      <div className="space-y-1 min-w-[140px]">
        {bars.map(({ key, icon, pct, base }) => (
          <div key={key} className="flex items-center gap-1.5">
            <span className="text-xs w-4">{icon}</span>
            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
              <div className={`h-full ${fillColor(pct, base)} rounded-full transition-all duration-700`} style={{ width: `${pct}%` }} />
            </div>
            <span className={`text-xs tabular-nums w-8 text-right ${fillText(pct)}`}>{pct}%</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {bars.map(({ key, icon, label, pct, base }) => (
        <div key={key}>
          <div className="flex items-center justify-between mb-0.5">
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <span>{icon}</span>{label}
            </span>
            <span className={`text-xs tabular-nums ${fillText(pct)}`}>{pct}%</span>
          </div>
          <div className="w-full h-3 bg-muted/50 rounded-full overflow-hidden">
            <div className={`h-full ${fillColor(pct, base)} rounded-full transition-all duration-700`} style={{ width: `${pct}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

interface BinForm {
  name: string; type: string; category: string; status: string;
  fillLevel: number; recyclableFill: number; biodegradableFill: number; nonBiodegradableFill: number;
  address: string; lat: number; lng: number;
}
const defaultForm: BinForm = {
  name: "", type: "plastic", category: "recyclable", status: "active",
  fillLevel: 0, recyclableFill: 0, biodegradableFill: 0, nonBiodegradableFill: 0,
  address: "", lat: 13.0827, lng: 80.2707,
};

function defaultCategoryForType(type: string) {
  if (type === "organic") return "biodegradable";
  if (type === "mixed") return "non-biodegradable";
  return "recyclable";
}

type ViewMode = "table" | "cards";

export default function BinsPage() {
  const queryClient = useQueryClient();
  const [filterType, setFilterType] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [showDialog, setShowDialog] = useState(false);
  const [editBin, setEditBin] = useState<GetBinsResponseItem | null>(null);
  const [form, setForm] = useState<BinForm>(defaultForm);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const params: Record<string, string> = {};
  if (filterType) params.type = filterType;
  if (filterStatus) params.status = filterStatus;
  if (filterCategory) params.category = filterCategory;

  const { data: allBins = [], isLoading } = useGetBins(params as any, {
    query: { queryKey: getGetBinsQueryKey(params as any), refetchInterval: 20_000 },
  });

  const bins = search
    ? allBins.filter(b => b.name.toLowerCase().includes(search.toLowerCase()) || b.address.toLowerCase().includes(search.toLowerCase()))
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
      name: bin.name, type: bin.type, category: bin.category, status: bin.status,
      fillLevel: bin.fillLevel, recyclableFill: bin.recyclableFill,
      biodegradableFill: bin.biodegradableFill, nonBiodegradableFill: bin.nonBiodegradableFill,
      address: bin.address, lat: bin.lat, lng: bin.lng,
    });
    setShowDialog(true);
  };
  const closeDialog = () => { setShowDialog(false); setEditBin(null); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = { ...form, fillLevel: Number(form.fillLevel), recyclableFill: Number(form.recyclableFill), biodegradableFill: Number(form.biodegradableFill), nonBiodegradableFill: Number(form.nonBiodegradableFill), lat: Number(form.lat), lng: Number(form.lng) } as any;
    if (editBin) updateBin.mutate({ id: editBin.id, data });
    else createBin.mutate({ data });
  };

  // Summary stats
  const catCounts = { biodegradable: 0, "non-biodegradable": 0, recyclable: 0 };
  let avgR = 0, avgB = 0, avgN = 0;
  for (const b of allBins) {
    const c = b.category as keyof typeof catCounts;
    if (c in catCounts) catCounts[c]++;
    avgR += b.recyclableFill; avgB += b.biodegradableFill; avgN += b.nonBiodegradableFill;
  }
  if (allBins.length > 0) { avgR = Math.round(avgR / allBins.length); avgB = Math.round(avgB / allBins.length); avgN = Math.round(avgN / allBins.length); }
  const fullCount = allBins.filter(b => b.status === "full").length;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-foreground">Bins Management</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{allBins.length} bins · {fullCount} full · auto-refreshes every 20s</p>
        </div>
        <button onClick={openAdd} className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Add Bin
        </button>
      </div>

      {/* Network-wide fill summary */}
      <div className="bg-card border border-card-border rounded-xl p-5 mb-5">
        <h2 className="text-sm font-semibold text-foreground mb-3">Network Average Fill — All {allBins.length} Bins</h2>
        <ThreeFillBars recyclableFill={avgR} biodegradableFill={avgB} nonBiodegradableFill={avgN} />
      </div>

      {/* Category summary */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        {(Object.entries(CATEGORY_CFG) as [keyof typeof CATEGORY_CFG, typeof CATEGORY_CFG[keyof typeof CATEGORY_CFG]][]).map(([key, cfg]) => (
          <button key={key} onClick={() => setFilterCategory(filterCategory === key ? "" : key)}
            className={`${cfg.light} border rounded-xl p-3 text-left transition-all ${filterCategory === key ? "ring-2 ring-primary border-primary/40" : "border-border hover:shadow-sm"}`}>
            <div className="flex items-center justify-between">
              <span className="text-base">{cfg.icon}</span>
              <span className="text-xl font-bold tabular-nums text-foreground">{catCounts[key]}</span>
            </div>
            <p className="text-xs font-semibold text-foreground mt-1">{cfg.label}</p>
          </button>
        ))}
      </div>

      {/* Filters + toggle */}
      <div className="flex flex-wrap gap-2 mb-4 items-center">
        <input type="search" placeholder="Search name or address..." value={search} onChange={e => setSearch(e.target.value)}
          className="text-sm border border-input rounded-lg px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-ring w-52" />
        <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)}
          className="text-sm border border-input rounded-lg px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">All Categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{CATEGORY_CFG[c].label}</option>)}
        </select>
        <select value={filterType} onChange={e => setFilterType(e.target.value)}
          className="text-sm border border-input rounded-lg px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">All Types</option>
          {WASTE_TYPES.map(t => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          className="text-sm border border-input rounded-lg px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
        </select>
        {(filterType || filterStatus || filterCategory || search) && (
          <button onClick={() => { setFilterType(""); setFilterStatus(""); setFilterCategory(""); setSearch(""); }} className="text-sm text-muted-foreground hover:text-foreground px-2">Clear</button>
        )}
        <div className="ml-auto flex rounded-lg border border-input overflow-hidden">
          <button onClick={() => setViewMode("table")} className={`px-3 py-1.5 text-xs ${viewMode === "table" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}>Table</button>
          <button onClick={() => setViewMode("cards")} className={`px-3 py-1.5 text-xs ${viewMode === "cards" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}>Cards</button>
        </div>
      </div>

      {/* Cards view — shows 3 fill bars prominently */}
      {viewMode === "cards" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {isLoading ? Array(9).fill(0).map((_, i) => <div key={i} className="h-64 bg-muted rounded-xl animate-pulse" />) :
           bins.length === 0 ? <div className="col-span-3 text-center py-12 text-muted-foreground text-sm">No bins found</div> :
           bins.map(bin => {
            const cat = CATEGORY_CFG[bin.category as keyof typeof CATEGORY_CFG];
            const overall = bin.fillLevel;
            return (
              <div key={bin.id} className={`bg-card border border-card-border rounded-xl overflow-hidden`}>
                {/* Top bar colored by overall fill */}
                <div className={`h-1.5 w-full ${overall >= 90 ? "bg-red-500" : overall >= 60 ? "bg-amber-500" : "bg-green-500"}`} style={{ width: "100%" }} />
                <div className="p-4">
                  {/* Name + status */}
                  <div className="flex items-start justify-between mb-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-foreground leading-tight truncate">{bin.name}</p>
                      <p className="text-xs text-muted-foreground truncate mt-0.5">{bin.address}</p>
                    </div>
                    <span className={`ml-2 flex-shrink-0 text-xs px-1.5 py-0.5 rounded-full border font-medium ${STATUS_COLORS[bin.status]}`}>{bin.status}</span>
                  </div>

                  {/* Category + type badges */}
                  <div className="flex gap-1.5 flex-wrap mb-3">
                    <span className={`inline-flex items-center gap-0.5 text-xs px-2 py-0.5 rounded-full border font-medium ${cat?.badge ?? ""}`}>
                      {cat?.icon} {cat?.label}
                    </span>
                    <span className={`inline-flex text-xs px-2 py-0.5 rounded-full border font-medium ${TYPE_COLORS[bin.type] ?? ""}`}>{bin.type}</span>
                  </div>

                  {/* THE KEY FEATURE: 3 fill bars */}
                  <div className="bg-muted/30 rounded-lg p-3 mb-3">
                    <p className="text-xs font-semibold text-foreground mb-2">Compartment Fill Levels</p>
                    <ThreeFillBars
                      recyclableFill={bin.recyclableFill}
                      biodegradableFill={bin.biodegradableFill}
                      nonBiodegradableFill={bin.nonBiodegradableFill}
                    />
                  </div>

                  {/* Overall fill */}
                  <div className="flex items-center justify-between text-xs text-muted-foreground mb-3">
                    <span>Overall capacity</span>
                    <span className={`font-bold tabular-nums ${fillText(overall)}`}>{overall}%</span>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2">
                    <button onClick={() => simulate.mutate({ id: bin.id })}
                      className="flex-1 text-xs py-1.5 bg-muted hover:bg-muted/80 rounded-lg font-medium transition-colors">
                      ↑ Simulate Fill
                    </button>
                    <button onClick={() => openEdit(bin)}
                      className="text-xs px-3 py-1.5 bg-primary/10 hover:bg-primary/20 rounded-lg text-primary font-medium">Edit</button>
                    <button onClick={() => setDeleteId(bin.id)}
                      className="text-xs px-2 py-1.5 bg-destructive/10 hover:bg-destructive/20 rounded-lg text-destructive">✕</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Table view — compact 3 fill bars */}
      {viewMode === "table" && (
        <div className="bg-card border border-card-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Bin Name</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Category</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground min-w-[180px]">Fill Levels (R / B / N)</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Address</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? Array(8).fill(0).map((_, i) => (
                  <tr key={i} className="border-b border-border">
                    <td colSpan={6} className="px-4 py-3"><div className="h-4 bg-muted rounded animate-pulse" /></td>
                  </tr>
                )) : bins.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground text-sm">No bins found</td></tr>
                ) : bins.map(bin => {
                  const cat = CATEGORY_CFG[bin.category as keyof typeof CATEGORY_CFG];
                  return (
                    <tr key={bin.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">{bin.name}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-medium border ${cat?.badge ?? ""}`}>
                          {cat?.icon} {cat?.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <ThreeFillBars recyclableFill={bin.recyclableFill} biodegradableFill={bin.biodegradableFill} nonBiodegradableFill={bin.nonBiodegradableFill} compact />
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_COLORS[bin.status]}`}>{bin.status}</span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs max-w-[160px] truncate">{bin.address}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <button onClick={() => simulate.mutate({ id: bin.id })} className="text-xs px-2 py-1 bg-muted hover:bg-muted/80 rounded">+Fill</button>
                          <button onClick={() => openEdit(bin)} className="text-xs px-2 py-1 bg-primary/10 hover:bg-primary/20 rounded text-primary">Edit</button>
                          <button onClick={() => setDeleteId(bin.id)} className="text-xs px-2 py-1 bg-destructive/10 hover:bg-destructive/20 rounded text-destructive">Del</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Dialog */}
      {showDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="font-semibold text-foreground">{editBin ? "Edit Bin" : "Add New Bin"}</h2>
              <button onClick={closeDialog} className="text-muted-foreground hover:text-foreground">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {[
                { label: "Bin Name", key: "name", type: "text" },
                { label: "Address", key: "address", type: "text" },
                { label: "Latitude", key: "lat", type: "number" },
                { label: "Longitude", key: "lng", type: "number" },
              ].map(({ label, key, type }) => (
                <div key={key}>
                  <label className="block text-xs font-medium text-foreground mb-1">{label}</label>
                  <input type={type} value={(form as any)[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} required
                    step={key === "lat" || key === "lng" ? "0.0001" : undefined}
                    className="w-full px-3 py-2 border border-input rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
                </div>
              ))}

              {/* 3 compartment fill inputs */}
              <div>
                <label className="block text-xs font-semibold text-foreground mb-2">Compartment Fill Levels (0–100%)</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: "recyclableFill", icon: "♻️", label: "Recyclable" },
                    { key: "biodegradableFill", icon: "🌿", label: "Biodegradable" },
                    { key: "nonBiodegradableFill", icon: "⚠️", label: "Non-Bio" },
                  ].map(({ key, icon, label }) => (
                    <div key={key} className="text-center">
                      <div className="text-lg mb-1">{icon}</div>
                      <input type="number" min="0" max="100" value={(form as any)[key]}
                        onChange={e => setForm(f => ({ ...f, [key]: Number(e.target.value) }))}
                        className="w-full px-2 py-2 border border-input rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring text-center font-medium" />
                      <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
                    </div>
                  ))}
                </div>
                {/* Live preview */}
                <div className="mt-3 bg-muted/30 rounded-lg p-3">
                  <ThreeFillBars recyclableFill={Number(form.recyclableFill)} biodegradableFill={Number(form.biodegradableFill)} nonBiodegradableFill={Number(form.nonBiodegradableFill)} />
                </div>
              </div>

              {/* Waste type */}
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Waste Type</label>
                <select value={form.type}
                  onChange={e => setForm(f => ({ ...f, type: e.target.value, category: defaultCategoryForType(e.target.value) }))}
                  className="w-full px-3 py-2 border border-input rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring">
                  {WASTE_TYPES.map(t => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
                </select>
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-medium text-foreground mb-2">Waste Category</label>
                <div className="grid grid-cols-3 gap-2">
                  {CATEGORIES.map(c => {
                    const cfg = CATEGORY_CFG[c];
                    return (
                      <button key={c} type="button" onClick={() => setForm(f => ({ ...f, category: c }))}
                        className={`flex flex-col items-center gap-1 py-2 px-1 rounded-lg border-2 text-center transition-all ${form.category === c ? "border-primary bg-primary/5" : "border-input hover:border-primary/40"}`}>
                        <span className="text-base">{cfg.icon}</span>
                        <span className="text-xs font-medium leading-tight">{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Status</label>
                <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
                  className="w-full px-3 py-2 border border-input rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring">
                  {STATUSES.map(s => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={closeDialog} className="flex-1 py-2 border border-border rounded-lg text-sm hover:bg-muted">Cancel</button>
                <button type="submit" disabled={createBin.isPending || updateBin.isPending}
                  className="flex-1 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-60">
                  {editBin ? "Save Changes" : "Add Bin"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {deleteId !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-sm p-6">
            <h2 className="font-semibold mb-2">Delete Bin</h2>
            <p className="text-sm text-muted-foreground mb-6">This cannot be undone.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteId(null)} className="flex-1 py-2 border border-border rounded-lg text-sm hover:bg-muted">Cancel</button>
              <button onClick={() => deleteBin.mutate({ id: deleteId })} disabled={deleteBin.isPending}
                className="flex-1 py-2 bg-destructive text-destructive-foreground rounded-lg text-sm font-medium disabled:opacity-60">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
