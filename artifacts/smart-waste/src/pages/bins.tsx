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
const STATUSES = ["active", "full", "maintenance"];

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

interface BinForm {
  name: string; type: string; status: string; fillLevel: number; address: string; lat: number; lng: number;
}
const defaultForm: BinForm = { name: "", type: "plastic", status: "active", fillLevel: 0, address: "", lat: 13.0827, lng: 80.2707 };

function FillBar({ level }: { level: number }) {
  const color = level >= 90 ? "bg-red-500" : level >= 60 ? "bg-amber-500" : "bg-green-500";
  const textColor = level >= 90 ? "text-red-600" : level >= 60 ? "text-amber-600" : "text-green-600";
  return (
    <div className="flex items-center gap-2">
      <div className="w-20 h-2 bg-muted rounded-full overflow-hidden flex-shrink-0">
        <div className={`h-full ${color} rounded-full transition-all duration-500`} style={{ width: `${level}%` }} />
      </div>
      <span className={`text-xs font-semibold tabular-nums ${textColor}`}>{level}%</span>
    </div>
  );
}

export default function BinsPage() {
  const queryClient = useQueryClient();
  const [filterType, setFilterType] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [search, setSearch] = useState("");
  const [showDialog, setShowDialog] = useState(false);
  const [editBin, setEditBin] = useState<GetBinsResponseItem | null>(null);
  const [form, setForm] = useState<BinForm>(defaultForm);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const params = {
    ...(filterType ? { type: filterType } : {}),
    ...(filterStatus ? { status: filterStatus } : {}),
  };

  const { data: allBins = [], isLoading } = useGetBins(params, {
    query: {
      queryKey: getGetBinsQueryKey(params),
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
    setForm({ name: bin.name, type: bin.type, status: bin.status, fillLevel: bin.fillLevel, address: bin.address, lat: bin.lat, lng: bin.lng });
    setShowDialog(true);
  };
  const closeDialog = () => { setShowDialog(false); setEditBin(null); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = { ...form, fillLevel: Number(form.fillLevel), lat: Number(form.lat), lng: Number(form.lng) } as any;
    if (editBin) updateBin.mutate({ id: editBin.id, data });
    else createBin.mutate({ data });
  };

  // Summary counts
  const fullCount = allBins.filter((b) => b.status === "full").length;
  const avgFill = allBins.length > 0 ? Math.round(allBins.reduce((s, b) => s + b.fillLevel, 0) / allBins.length) : 0;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground">Bins Management</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {allBins.length} bins total · {fullCount} full · avg {avgFill}% fill
          </p>
        </div>
        <button onClick={openAdd} className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition-opacity flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Add Bin
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-4">
        <input
          type="search"
          placeholder="Search by name or address..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="text-sm border border-input rounded-lg px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-ring w-56"
        />
        <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="text-sm border border-input rounded-lg px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">All Types</option>
          {WASTE_TYPES.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="text-sm border border-input rounded-lg px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
        </select>
        {(filterType || filterStatus || search) && (
          <button onClick={() => { setFilterType(""); setFilterStatus(""); setSearch(""); }} className="text-sm text-muted-foreground hover:text-foreground px-2">
            Clear filters
          </button>
        )}
      </div>

      <div className="bg-card border border-card-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Name</th>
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
                    <td colSpan={6} className="px-4 py-3"><div className="h-4 bg-muted rounded animate-pulse" /></td>
                  </tr>
                ))
              ) : bins.length > 0 ? (
                bins.map((bin) => (
                  <tr key={bin.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">{bin.name}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${TYPE_COLORS[bin.type] ?? ""}`}>
                        {bin.type}
                      </span>
                    </td>
                    <td className="px-4 py-3"><FillBar level={bin.fillLevel} /></td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_COLORS[bin.status] ?? ""}`}>
                        {bin.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs max-w-[200px] truncate">{bin.address}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button onClick={() => simulate.mutate({ id: bin.id })} className="text-xs px-2 py-1 bg-muted hover:bg-muted/80 rounded text-foreground transition-colors whitespace-nowrap" title="Simulate fill +5–15%">
                          +Fill
                        </button>
                        <button onClick={() => openEdit(bin)} className="text-xs px-2 py-1 bg-primary/10 hover:bg-primary/20 rounded text-primary transition-colors">
                          Edit
                        </button>
                        <button onClick={() => setDeleteId(bin.id)} className="text-xs px-2 py-1 bg-destructive/10 hover:bg-destructive/20 rounded text-destructive transition-colors">
                          Del
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground text-sm">No bins found</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {bins.length > 0 && (
          <div className="px-4 py-2 border-t border-border bg-muted/20 text-xs text-muted-foreground">
            Showing {bins.length} bin{bins.length !== 1 ? "s" : ""} · Auto-refreshes every 20s
          </div>
        )}
      </div>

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
                { label: "Name", key: "name", type: "text", required: true },
                { label: "Address", key: "address", type: "text", required: true },
                { label: "Fill Level (0–100)", key: "fillLevel", type: "number", required: true },
                { label: "Latitude", key: "lat", type: "number", required: true },
                { label: "Longitude", key: "lng", type: "number", required: true },
              ].map(({ label, key, type, required }) => (
                <div key={key}>
                  <label className="block text-xs font-medium text-foreground mb-1">{label}</label>
                  <input
                    type={type}
                    value={(form as any)[key]}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    required={required}
                    step={key === "lat" || key === "lng" ? "0.0001" : undefined}
                    className="w-full px-3 py-2 border border-input rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              ))}
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Waste Type</label>
                <select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))} className="w-full px-3 py-2 border border-input rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring">
                  {WASTE_TYPES.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className="w-full px-3 py-2 border border-input rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring">
                  {STATUSES.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={closeDialog} className="flex-1 py-2 border border-border rounded-lg text-sm text-foreground hover:bg-muted transition-colors">Cancel</button>
                <button type="submit" disabled={createBin.isPending || updateBin.isPending} className="flex-1 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-60">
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
              <button onClick={() => deleteBin.mutate({ id: deleteId })} disabled={deleteBin.isPending} className="flex-1 py-2 bg-destructive text-destructive-foreground rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-60">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
