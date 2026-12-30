import { plateParts } from "@/lib/format";
import { cn } from "./ui/styles";

const sizes = { sm: "text-[12px] [&>span]:px-1.5 [&>span]:py-[3px]", md: "text-[14px] [&>span]:px-2 [&>span]:py-1", lg: "text-[20px] [&>span]:px-3 [&>span]:py-1.5" };

/** Госномер выглядит как настоящий — мастер узнаёт машину с одного взгляда. */
export function Plate({ plate, size = "sm" }: { plate: string; size?: keyof typeof sizes }) {
  const { main, region } = plateParts(plate);
  return (
    <span className={cn("num inline-flex shrink-0 items-stretch overflow-hidden rounded-sm border-[1.5px] border-ink/80 bg-white align-middle leading-none font-semibold tracking-wide whitespace-nowrap text-ink", sizes[size])}>
      {region && <span aria-hidden className="flex items-end border-r-[1.5px] border-ink/80 !px-1 text-[0.6em] font-bold text-[#0a6190]">KZ</span>}
      <span>{main}</span>
      {region && <span className="border-l-[1.5px] border-ink/80">{region}</span>}
    </span>
  );
}
