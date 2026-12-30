"use client";
import { Camera, LoaderCircle, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { deleteDefect, removePhoto, saveDefect } from "@/app/(cabinet)/inspections/actions";
import type { Severity, SystemCategory } from "@/generated/prisma/enums";
import { CATEGORY_ORDER } from "@/lib/checklist";
import { formatMoney } from "@/lib/format";
import { CATEGORY_LABELS, SEVERITY_LABELS } from "@/lib/labels";
import { ConfirmButton } from "../confirm-button";
import { SeverityBadge } from "../status";
import { buttonClass, cn } from "../ui/styles";
import { useToast } from "../ui/toast";
import { shrinkImage } from "./shrink-image";

export type EditorDefect = {
  id: string;
  category: SystemCategory;
  title: string;
  description: string | null;
  severity: Severity;
  recommendation: string;
  cost: number | null;
  photos: { id: string; url: string }[];
};
export type Suggestion = { itemId: string; category: SystemCategory; name: string; repair: boolean };

type Draft = { key: number; defect?: EditorDefect; preset?: { category: SystemCategory; title: string; severity: Severity } };

const MAX_PHOTOS = 8;
const SEVERITIES: [Severity, string][] = [["LOW", "ring-line-strong bg-sunken"], ["MEDIUM", "ring-warn-dot bg-warn-soft text-warn"], ["HIGH", "ring-bad-dot bg-bad-soft text-bad"], ["CRITICAL", "ring-bad bg-bad text-white"]];

export function DefectsEditor({ inspectionId, defects, suggestions }: { inspectionId: string; defects: EditorDefect[]; suggestions: Suggestion[] }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const keys = useRef(0);
  const open = (value: Omit<Draft, "key">) => setDraft({ ...value, key: ++keys.current });

  return (
    <div className="grid gap-3">
      {!draft && suggestions.length > 0 && (
        <section className="rounded-xl border border-warn-dot/40 bg-warn-soft px-4 py-3 sm:px-5">
          <h2 className="font-semibold text-warn">Отмечено при осмотре</h2>
          <p className="text-[13px] text-warn">Опишите неисправность, чтобы клиент увидел фото, рекомендацию и смог ответить.</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button key={s.itemId} type="button" className={buttonClass("secondary", "sm")}
                onClick={() => open({ preset: { category: s.category, title: s.name, severity: s.repair ? "HIGH" : "MEDIUM" } })}>
                <Plus className="size-3.5" aria-hidden />{s.name}
              </button>
            ))}
          </div>
        </section>
      )}

      {defects.map((d) =>
        draft?.defect?.id === d.id ? (
          <DefectForm key={draft.key} inspectionId={inspectionId} draft={draft} current={d} onClose={() => setDraft(null)} />
        ) : (
          <article key={d.id} className="rounded-xl border border-line bg-surface p-4 sm:px-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={d.severity} />
                  <span className="text-[12px] text-faint">{CATEGORY_LABELS[d.category]}</span>
                </div>
                <h3 className="text-[15px] font-semibold">{d.title}</h3>
              </div>
              <div className="flex shrink-0 gap-1">
                <button type="button" onClick={() => open({ defect: d })} className={buttonClass("ghost", "md", "!w-10 !px-0 sm:!w-9")}>
                  <Pencil className="size-4" aria-hidden /><span className="sr-only">Изменить «{d.title}»</span>
                </button>
                <ConfirmButton action={() => deleteDefect(inspectionId, d.id)} title="Удалить неисправность?" text={`«${d.title}» и её фотографии будут удалены.`} confirmLabel="Удалить" variant="ghost" className="!w-10 !px-0 sm:!w-9">
                  <Trash2 className="size-4" aria-hidden /><span className="sr-only">Удалить «{d.title}»</span>
                </ConfirmButton>
              </div>
            </div>
            {d.description && <p className="mt-1 text-muted">{d.description}</p>}
            <p className="mt-2"><span className="text-faint">Рекомендация: </span>{d.recommendation}</p>
            {d.cost !== null && <p className="num mt-1 font-medium">{formatMoney(d.cost)}</p>}
            {d.photos.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {d.photos.map((p) => (
                  // eslint-disable-next-line @next/next/no-img-element -- фото доступно только по сессии
                  <img key={p.id} src={p.url} alt="Фото неисправности" className="h-16 w-20 rounded-md border border-line object-cover" />
                ))}
              </div>
            )}
          </article>
        ),
      )}

      {draft && !draft.defect ? (
        <DefectForm key={draft.key} inspectionId={inspectionId} draft={draft} onClose={() => setDraft(null)} />
      ) : (
        <button type="button" onClick={() => open({})} className="flex h-14 items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong bg-surface font-medium text-accent hover:border-accent hover:bg-accent-soft">
          <Plus className="size-4" aria-hidden />Добавить неисправность
        </button>
      )}
    </div>
  );
}

function DefectForm({ inspectionId, draft, current, onClose }: { inspectionId: string; draft: Draft; current?: EditorDefect; onClose: () => void }) {
  const { defect, preset } = draft;
  const router = useRouter();
  const toast = useToast();
  const form = useRef<HTMLFormElement>(null);
  // После сохранения запоминаем id: повторное нажатие не создаст дубликат
  const savedId = useRef<string | null>(defect?.id ?? null);
  const [severity, setSeverity] = useState<Severity>(defect?.severity ?? preset?.severity ?? "MEDIUM");
  const [files, setFiles] = useState<{ file: File; preview: string }[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const existing = current?.photos ?? [];
  const previews = useRef<string[]>([]);

  useEffect(() => {
    form.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    const urls = previews.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  function addFiles(list: FileList | null) {
    const room = MAX_PHOTOS - existing.length - files.length;
    const picked = Array.from(list ?? []);
    if (picked.length > room) toast(`Не больше ${MAX_PHOTOS} фотографий`, "error");
    const added = picked.slice(0, Math.max(0, room)).map((file) => {
      const preview = URL.createObjectURL(file);
      previews.current.push(preview);
      return { file, preview };
    });
    setFiles((now) => [...now, ...added]);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy("Сохраняем");
    setError(null);
    setErrors({});
    try {
      const result = await saveDefect(inspectionId, savedId.current, new FormData(event.currentTarget));
      if (result.error || !result.id) {
        setErrors(result.fields ?? {});
        setError(result.error ?? "Не получилось сохранить");
        return;
      }
      savedId.current = result.id;
      for (const [i, item] of files.entries()) {
        setBusy(`Загружаем фото ${i + 1} из ${files.length}`);
        const body = new FormData();
        body.set("inspectionId", inspectionId);
        body.set("defectId", result.id);
        body.set("file", await shrinkImage(item.file), "photo.jpg");
        const response = await fetch("/api/uploads", { method: "POST", body });
        if (!response.ok) {
          const message = await response.json().then((j: { error?: string }) => j.error).catch(() => null);
          setFiles(files.slice(i)); // уже загруженные повторно не отправляем
          setError(`Неисправность сохранена, но фото не загрузилось: ${message ?? "повторите попытку"}`);
          router.refresh();
          return;
        }
      }
      toast(defect ? "Изменения сохранены" : "Неисправность добавлена");
      router.refresh();
      onClose();
    } catch {
      setError("Нет связи с сервером. Введённое не пропало — повторите.");
    } finally {
      setBusy(null);
    }
  }

  const invalid = (name: string) => ({ "aria-invalid": !!errors[name], "aria-describedby": errors[name] ? `err-${name}` : undefined });
  const note = (name: string) => errors[name] && <p id={`err-${name}`} className="mt-1 text-[12px] text-bad">{errors[name]}</p>;
  const label = "mb-1.5 block text-[13px] font-medium";

  return (
    <form ref={form} method="post" noValidate onSubmit={submit} className="animate-rise scroll-mt-3 rounded-xl border border-accent bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5 sm:px-5">
        <h2 className="font-semibold">{defect ? "Изменить неисправность" : "Новая неисправность"}</h2>
        <button type="button" onClick={onClose} className={buttonClass("ghost", "sm", "!w-9 !px-0")}><X className="size-4" aria-hidden /><span className="sr-only">Закрыть</span></button>
      </div>
      <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
        <label>
          <span className={label}>Название</span>
          <input name="title" className="control" maxLength={120} defaultValue={defect?.title ?? preset?.title ?? ""} placeholder="Износ передних колодок" {...invalid("title")} />
          {note("title")}
        </label>
        <label>
          <span className={label}>Категория</span>
          <select name="category" className="control" defaultValue={defect?.category ?? preset?.category ?? ""} {...invalid("category")}>
            <option value="" disabled>Выберите</option>
            {CATEGORY_ORDER.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
          </select>
          {note("category")}
        </label>
        <label className="col-span-full">
          <span className={label}>Описание</span>
          <textarea name="description" rows={2} className="control" maxLength={2000} defaultValue={defect?.description ?? ""} placeholder="Что видно и чем это грозит, простыми словами" />
          {note("description")}
        </label>
        <fieldset className="col-span-full">
          <legend className={label}>Степень важности</legend>
          <input type="hidden" name="severity" value={severity} />
          <div role="radiogroup" className="grid grid-cols-4 gap-1">
            {SEVERITIES.map(([value, on]) => (
              <button key={value} type="button" role="radio" aria-checked={severity === value} onClick={() => setSeverity(value)}
                className={cn("h-10 rounded-md text-[12px] ring-1 ring-inset sm:h-9 sm:text-[13px]", severity === value ? cn("font-semibold", on) : "text-muted ring-line hover:bg-canvas")}>
                {SEVERITY_LABELS[value]}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="col-span-full">
          <span className={label}>Рекомендация мастера</span>
          <textarea name="recommendation" rows={2} className="control" maxLength={1000} defaultValue={defect?.recommendation ?? ""} placeholder="Заменить передние колодки" {...invalid("recommendation")} />
          {note("recommendation")}
        </label>
        <label>
          <span className={label}>Предварительная стоимость, ₸ <span className="font-normal text-faint">необязательно</span></span>
          <input name="estimatedCost" inputMode="numeric" className="control num" defaultValue={defect?.cost ?? ""} placeholder="25 000" {...invalid("estimatedCost")} />
          {note("estimatedCost")}
        </label>

        <div className="col-span-full">
          <span className={label}>Фотографии <span className="num font-normal text-faint">{existing.length + files.length} из {MAX_PHOTOS}</span></span>
          <div className="flex flex-wrap gap-2">
            {existing.map((p) => (
              <Thumb key={p.id} src={p.url} removeLabel="Удалить фото" onRemove={async () => {
                const result = await removePhoto(inspectionId, p.id);
                if (result.error) toast(result.error, "error");
                else router.refresh();
              }} />
            ))}
            {files.map((f) => <Thumb key={f.preview} src={f.preview} removeLabel="Убрать фото" onRemove={() => setFiles((now) => now.filter((x) => x !== f))} />)}
            {existing.length + files.length < MAX_PHOTOS && (
              <label className="grid h-20 w-24 cursor-pointer place-items-center rounded-md border border-dashed border-line-strong text-center text-[12px] text-muted focus-within:outline-2 focus-within:outline-accent hover:border-accent hover:text-accent">
                <span><Camera className="mx-auto mb-1 size-5" aria-hidden />Добавить</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" aria-label="Добавить фотографии"
                  onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
              </label>
            )}
          </div>
        </div>

        {error && <p role="alert" className="col-span-full rounded-md bg-bad-soft px-3 py-2 text-bad">{error}</p>}
        <div className="col-span-full flex justify-end gap-2">
          <button type="button" onClick={onClose} className={buttonClass("secondary", "lg")}>Отмена</button>
          <button type="submit" disabled={!!busy} className={buttonClass("primary", "lg")}>
            {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
            {busy ?? "Сохранить неисправность"}
          </button>
        </div>
      </div>
    </form>
  );
}

function Thumb({ src, onRemove, removeLabel }: { src: string; onRemove: () => void; removeLabel: string }) {
  return (
    <span className="relative">
      {/* eslint-disable-next-line @next/next/no-img-element -- локальный предпросмотр и фото по сессии */}
      <img src={src} alt="Фото неисправности" className="h-20 w-24 rounded-md border border-line object-cover" />
      <button type="button" onClick={onRemove} className="absolute -top-2 -right-2 grid size-7 place-items-center rounded-full border border-line-strong bg-surface text-muted hover:text-bad">
        <X className="size-3.5" aria-hidden /><span className="sr-only">{removeLabel}</span>
      </button>
    </span>
  );
}
