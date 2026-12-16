"use client";

import { api } from "@backend/_generated/api";
import type { Doc } from "@backend/_generated/dataModel";
import { useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { ChipGroup } from "@/components/ui/chip-group";
import { inputClass } from "@/components/ui/field";
import { formatDay, windowFrom } from "@/lib/dates";
import { categoryLabels } from "@/lib/labels";
import { ToolRow } from "./tool-row";

type Category = Doc<"tools">["category"];
type Filter = "all" | Category;

const filterOptions: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  ...(Object.entries(categoryLabels) as [Category, string][]).map(([value, label]) => ({
    value,
    label,
  })),
];

export function FindTools() {
  const [text, setText] = useState("");
  const [debounced, setDebounced] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  // Wait for a pause in typing before asking the server
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(text), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const result = useQuery(api.tools.search, {
    category: filter === "all" ? undefined : filter,
    text: debounced.trim() || undefined,
  });

  // Keep showing the previous list while a new search loads, so it doesn't flash
  const [shown, setShown] = useState(result);
  if (result !== undefined && result !== shown) setShown(result);

  const window = shown ? windowFrom(shown.today) : [];

  return (
    <div className="mt-6 flex flex-col gap-4">
      <input
        type="search"
        className={inputClass}
        placeholder="Search tools"
        aria-label="Search tools"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <ChipGroup label="Category" options={filterOptions} value={filter} onChange={setFilter} />

      {shown === undefined ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading tools">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[82px] animate-pulse rounded-xl bg-chip" />
          ))}
        </div>
      ) : shown.tools.length === 0 ? (
        <p className="rounded-xl border border-line bg-card p-6 text-muted">
          {text.trim() || filter !== "all"
            ? "No tools match. Try another search or category."
            : "No neighbours have listed a tool yet."}
        </p>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {shown.tools.map((tool) => (
              <ToolRow key={tool._id} tool={tool} today={shown.today} />
            ))}
          </ul>
          <p className="text-sm text-muted">
            Dark cells are booked. Dates run {formatDay(window[0])} to{" "}
            {formatDay(window[window.length - 1])}.
          </p>
        </>
      )}
    </div>
  );
}
