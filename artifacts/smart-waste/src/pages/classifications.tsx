import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetClassifications,
  useDeleteClassification,
  getGetClassificationsQueryKey,
} from "@workspace/api-client-react";

export default function ClassificationsPage() {
  const [search, setSearch] = useState("");
  const queryClient = useQueryClient();

  const { data: classifications, isLoading } = useGetClassifications({ query: { queryKey: getGetClassificationsQueryKey() } });

  const deleteClass = useDeleteClassification({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetClassificationsQueryKey() }),
    },
  });

  const filtered = (classifications ?? []).filter((c) =>
    c.wasteType.toLowerCase().includes(search.toLowerCase()) ||
    c.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-foreground">Waste Classifications</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Reference guide for waste types and disposal methods</p>
        </div>
        <input
          type="search"
          placeholder="Search classifications..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-60 px-3 py-2 border border-input rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array(6).fill(0).map((_, i) => (
            <div key={i} className="h-40 bg-muted rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((c) => (
            <div key={c.id} className="bg-card border border-card-border rounded-xl p-5 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold text-sm"
                    style={{ backgroundColor: c.colorCode }}
                  >
                    {c.wasteType.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground text-sm">{c.wasteType}</h3>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${c.recyclable ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                      {c.recyclable ? "Recyclable" : "Non-recyclable"}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => deleteClass.mutate({ id: c.id })}
                  className="text-muted-foreground hover:text-destructive transition-colors"
                  title="Delete"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
              <p className="text-xs text-muted-foreground mb-3 leading-relaxed">{c.description}</p>
              <div className="border-t border-border pt-3">
                <p className="text-xs font-medium text-foreground mb-1">Disposal Method</p>
                <p className="text-xs text-muted-foreground leading-relaxed">{c.disposalMethod}</p>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-3 text-center py-12 text-muted-foreground text-sm">
              No classifications found
            </div>
          )}
        </div>
      )}
    </div>
  );
}
