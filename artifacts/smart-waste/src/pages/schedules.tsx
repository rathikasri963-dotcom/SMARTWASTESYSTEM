import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetSchedules,
  useGetBins,
  useCreateSchedule,
  useUpdateSchedule,
  useDeleteSchedule,
  getGetSchedulesQueryKey,
  getGetBinsQueryKey,
} from "@workspace/api-client-react";
import type { GetSchedulesResponseItem } from "@workspace/api-client-react";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  "in-progress": "bg-blue-100 text-blue-700",
  completed: "bg-green-100 text-green-700",
};

interface ScheduleForm {
  binId: number;
  scheduledDate: string;
  status: string;
  collectorName: string;
  notes: string;
}

export default function SchedulesPage() {
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [form, setForm] = useState<ScheduleForm>({ binId: 0, scheduledDate: "", status: "pending", collectorName: "", notes: "" });
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: schedules, isLoading } = useGetSchedules({ query: { queryKey: getGetSchedulesQueryKey() } });
  const { data: bins } = useGetBins(undefined, { query: { queryKey: getGetBinsQueryKey() } });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getGetSchedulesQueryKey() });

  const createSchedule = useCreateSchedule({ mutation: { onSuccess: () => { invalidate(); setShowDialog(false); } } });
  const updateSchedule = useUpdateSchedule({ mutation: { onSuccess: () => invalidate() } });
  const deleteSchedule = useDeleteSchedule({ mutation: { onSuccess: () => { invalidate(); setDeleteId(null); } } });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createSchedule.mutate({ data: { ...form, binId: Number(form.binId), notes: form.notes || null } as any });
  };

  const changeStatus = (id: number, status: string) => {
    updateSchedule.mutate({ id, data: { status: status as any } });
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-foreground">Collection Schedules</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage waste collection schedules</p>
        </div>
        <button onClick={() => setShowDialog(true)} className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition-opacity">
          + Add Schedule
        </button>
      </div>

      <div className="bg-card border border-card-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                {["Bin", "Scheduled Date", "Collector", "Status", "Notes", "Actions"].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array(4).fill(0).map((_, i) => (
                  <tr key={i} className="border-b border-border">
                    <td colSpan={6} className="px-4 py-3"><div className="h-4 bg-muted rounded animate-pulse" /></td>
                  </tr>
                ))
              ) : schedules && schedules.length > 0 ? (
                schedules.map((s) => (
                  <tr key={s.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 font-medium text-foreground">{s.binName ?? `Bin #${s.binId}`}</td>
                    <td className="px-4 py-3 text-muted-foreground">{s.scheduledDate}</td>
                    <td className="px-4 py-3 text-foreground">{s.collectorName}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[s.status] ?? ""}`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs max-w-[140px] truncate">{s.notes ?? "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 flex-wrap">
                        {s.status !== "completed" && (
                          <button onClick={() => changeStatus(s.id, "completed")} className="text-xs px-2 py-1 bg-green-100 hover:bg-green-200 rounded text-green-700 transition-colors">
                            Complete
                          </button>
                        )}
                        {s.status === "pending" && (
                          <button onClick={() => changeStatus(s.id, "in-progress")} className="text-xs px-2 py-1 bg-blue-100 hover:bg-blue-200 rounded text-blue-700 transition-colors">
                            Start
                          </button>
                        )}
                        <button onClick={() => setDeleteId(s.id)} className="text-xs px-2 py-1 bg-destructive/10 hover:bg-destructive/20 rounded text-destructive transition-colors">
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground text-sm">No schedules found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="font-semibold text-foreground">Add Collection Schedule</h2>
              <button onClick={() => setShowDialog(false)} className="text-muted-foreground hover:text-foreground">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Bin</label>
                <select value={form.binId} onChange={(e) => setForm((f) => ({ ...f, binId: Number(e.target.value) }))} required className="w-full px-3 py-2 border border-input rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring">
                  <option value={0}>Select a bin...</option>
                  {(bins ?? []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Scheduled Date</label>
                <input type="date" value={form.scheduledDate} onChange={(e) => setForm((f) => ({ ...f, scheduledDate: e.target.value }))} required className="w-full px-3 py-2 border border-input rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Collector Name</label>
                <input type="text" value={form.collectorName} onChange={(e) => setForm((f) => ({ ...f, collectorName: e.target.value }))} required className="w-full px-3 py-2 border border-input rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Notes (optional)</label>
                <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} className="w-full px-3 py-2 border border-input rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowDialog(false)} className="flex-1 py-2 border border-border rounded-lg text-sm text-foreground hover:bg-muted transition-colors">Cancel</button>
                <button type="submit" disabled={createSchedule.isPending} className="flex-1 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-60">
                  Add Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteId !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-sm p-6">
            <h2 className="font-semibold text-foreground mb-2">Delete Schedule</h2>
            <p className="text-sm text-muted-foreground mb-6">Are you sure you want to delete this schedule?</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteId(null)} className="flex-1 py-2 border border-border rounded-lg text-sm hover:bg-muted transition-colors">Cancel</button>
              <button onClick={() => deleteSchedule.mutate({ id: deleteId })} disabled={deleteSchedule.isPending} className="flex-1 py-2 bg-destructive text-destructive-foreground rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-60">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
