import type { Decision, ItemStatus, Role, Severity, SystemCategory } from "@/generated/prisma/enums";

export const CATEGORY_LABELS: Record<SystemCategory, string> = {
  ENGINE: "Двигатель",
  TRANSMISSION: "Коробка передач",
  BRAKES: "Тормозная система",
  SUSPENSION: "Подвеска",
  STEERING: "Рулевое управление",
  ELECTRICS: "Электрика",
  COOLING: "Охлаждение",
  BODY: "Кузов",
  WHEELS: "Шины и колёса",
};

export const ITEM_STATUS_LABELS: Record<ItemStatus, string> = {
  OK: "Исправно",
  ATTENTION: "Требует внимания",
  REPAIR: "Требуется ремонт",
  NOT_CHECKED: "Не проверено",
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  LOW: "Низкая",
  MEDIUM: "Средняя",
  HIGH: "Высокая",
  CRITICAL: "Критическая",
};

export const SEVERITY_RANK: Record<Severity, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

export const DECISION_LABELS: Record<Decision | "PENDING", string> = {
  PENDING: "Ждёт решения",
  APPROVED: "Согласовано",
  DECLINED: "Отказ",
  POSTPONED: "Отложено",
};

export const ROLE_LABELS: Record<Role, string> = { OWNER: "Владелец", MASTER: "Мастер" };
