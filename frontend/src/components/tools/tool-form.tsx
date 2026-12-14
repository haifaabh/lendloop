"use client";

import { api } from "@backend/_generated/api";
import type { Doc, Id } from "@backend/_generated/dataModel";
import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { ErrorMessage, Field, inputClass } from "@/components/ui/field";
import { PhotoSlot } from "@/components/ui/photo-slot";
import { errorMessage } from "@/lib/errors";
import { categoryLabels, conditionLabels } from "@/lib/labels";
import { ToolCard } from "./tool-card";

type Category = Doc<"tools">["category"];
type Condition = Doc<"tools">["condition"];

export type ToolFormValues = {
  toolId: Id<"tools">;
  name: string;
  category: Category;
  condition: Condition;
  description: string;
  photoUrl: string | null;
};

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const categoryOptions = Object.entries(categoryLabels) as [Category, string][];
const conditionOptions = (Object.entries(conditionLabels) as [Condition, string][]).map(
  ([value, label]) => ({ value, label }),
);

// What happens to the photo when the form is saved
type PhotoChange =
  | { kind: "keep" }
  | { kind: "remove" }
  | { kind: "new"; file: File; previewUrl: string };

// Used for both "List a tool" (no initial values) and "Edit".
export function ToolForm({ initial }: { initial?: ToolFormValues }) {
  const router = useRouter();
  const generateUploadUrl = useMutation(api.tools.generateUploadUrl);
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);

  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState<Category>(initial?.category ?? "power_tools");
  const [condition, setCondition] = useState<Condition>(initial?.condition ?? "good");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [photo, setPhoto] = useState<PhotoChange>({ kind: "keep" });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Free the temporary preview when it is replaced or the form closes
  useEffect(() => {
    return () => {
      if (photo.kind === "new") URL.revokeObjectURL(photo.previewUrl);
    };
  }, [photo]);

  const previewUrl =
    photo.kind === "new"
      ? photo.previewUrl
      : photo.kind === "keep"
        ? (initial?.photoUrl ?? null)
        : null;

  function pickPhoto(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("The photo must be a JPG or PNG.");
    } else if (file.size > MAX_PHOTO_BYTES) {
      setError("The photo must be 5 MB or smaller.");
    } else {
      setError(null);
      setPhoto({ kind: "new", file, previewUrl: URL.createObjectURL(file) });
    }
    if (fileInput.current) fileInput.current.value = "";
  }

  async function uploadPhoto(file: File): Promise<Id<"_storage">> {
    const uploadUrl = await generateUploadUrl();
    const response = await fetch(uploadUrl, {
      method: "POST",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!response.ok) throw new Error("upload failed");
    const { storageId } = (await response.json()) as { storageId: Id<"_storage"> };
    return storageId;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const uploaded = photo.kind === "new" ? await uploadPhoto(photo.file) : undefined;
      const fields = { name, category, condition, description };

      if (initial) {
        await update({
          toolId: initial.toolId,
          ...fields,
          photo: photo.kind === "remove" ? null : uploaded,
        });
      } else {
        await create({ ...fields, photoId: uploaded });
      }
      router.push("/my/listings");
    } catch (e) {
      setError(
        e instanceof TypeError || (e instanceof Error && e.message === "upload failed")
          ? "The photo could not be uploaded. Please try again."
          : errorMessage(e),
      );
      setSaving(false);
    }
  }

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="flex shrink-0 flex-col gap-2">
            <PhotoSlot
              url={previewUrl}
              alt="Photo preview"
              label="Add a photo"
              className="h-32 w-full sm:w-36"
            />
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="min-h-9 flex-1 px-3 text-sm"
                onClick={() => fileInput.current?.click()}
              >
                {previewUrl ? "Change" : "Add"}
              </Button>
              {previewUrl && (
                <Button
                  variant="outline"
                  className="min-h-9 px-3 text-sm"
                  onClick={() => setPhoto({ kind: "remove" })}
                >
                  Remove
                </Button>
              )}
            </div>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png"
              className="sr-only"
              aria-label="Photo file"
              onChange={(e) => pickPhoto(e.target.files?.[0])}
            />
          </div>

          <div className="flex flex-1 flex-col gap-4">
            <Field label="Name">
              <input
                className={inputClass}
                value={name}
                maxLength={80}
                required
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label="Category">
              <select
                className={inputClass}
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
              >
                {categoryOptions.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
        <p className="-mt-2 text-sm text-muted">Photo is optional. JPG or PNG, up to 5 MB.</p>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Condition</span>
          <ChipGroup
            label="Condition"
            options={conditionOptions}
            value={condition}
            onChange={setCondition}
          />
        </div>

        <Field label="Short description">
          <textarea
            className={`${inputClass} min-h-28 py-2`}
            value={description}
            maxLength={500}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>

        <ErrorMessage>{error}</ErrorMessage>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={saving || name.trim() === ""}>
            {saving ? "Saving…" : initial ? "Save changes" : "Publish listing"}
          </Button>
          <ButtonLink href="/my/listings" variant="outline">
            Cancel
          </ButtonLink>
        </div>
      </form>

      <aside className="h-fit rounded-xl border border-line bg-card p-4 lg:sticky lg:top-6">
        <h2 className="font-display text-lg font-bold">What the public sees</h2>
        <div className="mt-3">
          <ToolCard name={name.trim() || "Your tool"} category={category} photoUrl={previewUrl} />
        </div>
        <p className="mt-3 text-sm text-muted">
          Public: photo, name and category. Condition, description and your name show to
          signed-in neighbours.
        </p>
      </aside>
    </div>
  );
}
