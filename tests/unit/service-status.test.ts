import { describe, expect, it } from "vitest";
import { serviceStatus } from "@/lib/service-status";

describe("статус обслуживания в карточке автомобиля", () => {
  const visit = new Date("2026-12-30");

  it("вопрос клиенту важнее согласованных работ", () => {
    expect(serviceStatus([{ decision: "APPROVED" }, { decision: null }], visit).label).toBe("Ждёт решения клиента");
    expect(serviceStatus([{ decision: "APPROVED" }, { decision: "DECLINED" }], visit).label).toBe("Согласованы работы");
  });

  it("отказ и отсрочка не выдаются за отсутствие работ", () => {
    expect(serviceStatus([{ decision: "POSTPONED" }], visit).label).toBe("Есть невыполненные рекомендации");
  });

  it("без открытых рекомендаций различает, был ли визит", () => {
    expect(serviceStatus([], visit).label).toBe("Открытых работ нет");
    expect(serviceStatus([], null).label).toBe("Визитов ещё не было");
  });
});
