/** Кириллические буквы, неотличимые от латинских на номерах и VIN. */
const LOOKALIKES: Record<string, string> = {
  А: "A", В: "B", Е: "E", К: "K", М: "M", Н: "H", О: "O", Р: "P", С: "C", Т: "T", У: "Y", Х: "X",
};
const latinize = (s: string) => s.toUpperCase().replace(/[АВЕКМНОРСТУХ]/g, (c) => LOOKALIKES[c]!);

export const normalizePlate = (s: string) => latinize(s).replace(/[\s\-.|]/g, "");
export const normalizeVin = (s: string) => latinize(s).replace(/[\s-]/g, "");

/** Приводит телефон к виду +77011234567. Возвращает null, если это не похоже на номер. */
export function normalizePhone(input: string): string | null {
  if (!/^[\d\s()+\-.]+$/.test(input.trim())) return null;
  let digits = input.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("8") && !input.trim().startsWith("+")) digits = `7${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith("7")) digits = `7${digits}`;
  return digits.length >= 11 && digits.length <= 15 ? `+${digits}` : null;
}
