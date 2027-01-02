"use client";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "../ui/styles";

export function PhotoGallery({ photos, title }: { photos: { id: string; url: string }[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const move = (step: number) => setIndex((i) => (i + step + photos.length) % photos.length);
  const control = "grid size-11 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25";
  return (
    <>
      <div className={cn("grid gap-1.5", photos.length > 1 && "grid-cols-2")}>
        {photos.map((p, i) => (
          <button key={p.id} type="button" onClick={() => { setIndex(i); setOpen(true); dialog.current?.showModal(); }}
            className={cn("overflow-hidden rounded-xl bg-sunken ring-1 ring-line", photos.length % 2 === 1 && i === 0 && photos.length > 1 && "col-span-2")}>
            {/* eslint-disable-next-line @next/next/no-img-element -- доступ к фото только по токену */}
            <img src={p.url} alt={`${title}, фото ${i + 1}`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
          </button>
        ))}
      </div>
      <dialog ref={dialog} aria-label={title} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}
        onKeyDown={(e) => { if (e.key === "ArrowRight") move(1); if (e.key === "ArrowLeft") move(-1); }}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-black/95 p-0">
        <div className="flex h-full flex-col" onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
          <div className="flex items-center justify-between gap-3 p-3 text-white">
            <span className="num text-[13px]">{index + 1} из {photos.length}</span>
            <button type="button" autoFocus onClick={() => dialog.current?.close()} className={control}><X className="size-5" aria-hidden /><span className="sr-only">Закрыть</span></button>
          </div>
          {/* Полный размер подгружаем, только когда клиент открыл просмотр */}
          {open
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={photos[index]?.url} alt={`${title}, фото ${index + 1}`} className="min-h-0 flex-1 object-contain" />
            : <div className="flex-1" />}
          <div className="flex justify-center gap-6 p-4">
            {photos.length > 1 && (
              <>
                <button type="button" onClick={() => move(-1)} className={control}><ChevronLeft className="size-5" aria-hidden /><span className="sr-only">Предыдущее фото</span></button>
                <button type="button" onClick={() => move(1)} className={control}><ChevronRight className="size-5" aria-hidden /><span className="sr-only">Следующее фото</span></button>
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
