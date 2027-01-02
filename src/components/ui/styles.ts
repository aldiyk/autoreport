export const cn = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(" ");

const variants = {
  primary:
    "bg-linear-to-b from-[#4d6f9f] to-accent text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_1px_2px_rgb(24_33_47/0.22),0_8px_16px_-10px_rgb(69_102_150/0.8)] hover:from-accent hover:to-accent-hover",
  secondary:
    "border border-line-strong bg-linear-to-b from-white to-[#f2f4f7] text-ink shadow-[inset_0_1px_0_#fff,0_1px_2px_rgb(24_33_47/0.07)] hover:border-[#aab4c1] hover:to-sunken",
  ghost: "text-muted hover:bg-ink/6 hover:text-ink",
  danger: "border border-line-strong bg-surface text-bad shadow-[0_1px_2px_rgb(24_33_47/0.06)] hover:border-bad-dot hover:bg-bad-soft",
};
const sizes = {
  sm: "h-9 px-2.5 text-[13px] sm:h-8",
  md: "h-10 px-3.5 sm:h-9",
  lg: "h-11 px-5 text-[15px]",
};

export function buttonClass(variant: keyof typeof variants = "secondary", size: keyof typeof sizes = "md", extra?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap select-none",
    "transition-[color,background-color,border-color,box-shadow,transform] duration-150 active:translate-y-px",
    "disabled:cursor-not-allowed disabled:opacity-55 disabled:active:translate-y-0",
    variants[variant],
    sizes[size],
    extra,
  );
}
