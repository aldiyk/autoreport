export const cn = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(" ");

const variants = {
  primary: "bg-accent text-white hover:bg-accent-hover",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-canvas",
  ghost: "text-muted hover:bg-sunken hover:text-ink",
  danger: "border border-line-strong bg-surface text-bad hover:border-bad-dot hover:bg-bad-soft",
};
const sizes = {
  sm: "h-9 px-2.5 text-[13px] sm:h-8",
  md: "h-10 px-3.5 sm:h-9",
  lg: "h-11 px-5 text-[15px]",
};

export function buttonClass(variant: keyof typeof variants = "secondary", size: keyof typeof sizes = "md", extra?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-colors select-none",
    "disabled:cursor-not-allowed disabled:opacity-55",
    variants[variant],
    sizes[size],
    extra,
  );
}
