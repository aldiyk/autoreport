import "dotenv/config";
import { rm } from "node:fs/promises";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import type { Decision, ItemStatus, Severity, SystemCategory } from "@/generated/prisma/enums";
import { CHECKLIST } from "@/lib/checklist";
import { formatPlate, todayISO } from "@/lib/format";
import { DECISION_LABELS } from "@/lib/labels";
import { hashPassword } from "@/server/auth/password";
import { storageDir } from "@/server/env";
import { processImage } from "@/server/images";
import { newStorageKey, storage } from "@/server/storage";
import { createToken } from "@/server/tokens";
import { DEMO_PHOTOS, type DemoPhoto } from "./seed/photos";

if (process.env.NODE_ENV === "production" || process.env.DEMO_MODE !== "true") {
  console.error("Демо-данные загружаются только при DEMO_MODE=true и не в production.");
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const DOMAIN = "@demo.autoreport.local";
const DEMO_PASSWORD = "demo1234";

/** Дата «N дней назад» по казахстанскому календарю. */
const day = (ago: number) => new Date(new Date(`${todayISO()}T00:00:00Z`).getTime() - ago * 86_400_000);
const moment = (ago: number, hour = 11) => {
  const t = new Date(day(ago).getTime() + (hour - 5) * 3_600_000);
  return t > new Date() ? new Date(Date.now() - 20 * 60_000) : t;
};

type DefectSeed = {
  category: SystemCategory; item: string; title: string; description: string; severity: Severity;
  recommendation: string; cost?: number; photos?: DemoPhoto[]; decision?: Decision; done?: { parts: string; cost: number };
};
type InspectionSeed = {
  vehicle: number; ago: number; mileage: number; master: string; comment?: string; draft?: boolean; viewed?: boolean;
  defects: DefectSeed[]; workAgo?: number;
};

async function removeDemo() {
  for (const org of await db.organization.findMany({ where: { isDemo: true }, select: { id: true } })) {
    const where = { organizationId: org.id };
    // Порядок важен: сначала то, что ссылается на другие записи
    await db.$transaction([
      db.workOrderItem.deleteMany({ where }), db.workOrder.deleteMany({ where }), db.inspection.deleteMany({ where }),
      db.vehicle.deleteMany({ where }), db.customer.deleteMany({ where }), db.organization.delete({ where: { id: org.id } }),
    ]);
    await rm(path.join(storageDir(), org.id), { recursive: true, force: true });
  }
  await db.user.deleteMany({ where: { email: { endsWith: DOMAIN }, memberships: { none: {} } } });
}

async function main() {
  await removeDemo();

  const org = await db.organization.create({
    data: {
      name: "Азимут Моторс", isDemo: true, address: "г. Алматы, ул. Демонстрационная, 10",
      phone: "+77000000000", whatsapp: "+77000000000", email: `service${DOMAIN}`, workingHours: "Пн–Сб 9:00–19:00",
      reportNote: "Стоимость предварительная и может измениться после разборки узла.",
    },
  });
  const organizationId = org.id;
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const users: { id: string }[] = [];
  for (const [email, name, role, position] of [
    ["owner", "Данияр Ахметов", "OWNER", "Директор"],
    ["sergey", "Сергей Ким", "MASTER", "Мастер-диагност"],
    ["arman", "Арман Жумабеков", "MASTER", "Механик"],
  ] as const) {
    const user = await db.user.create({ data: { email: `${email}${DOMAIN}`, name, passwordHash } });
    await db.membership.create({ data: { organizationId, userId: user.id, role, position } });
    users.push(user);
  }

  const customerSeeds = [
    "Ерлан Сейтов", "Айгерим Нурланова", "Виктор Пак", "Мадина Оспанова", "Руслан Ибраев",
    "Ольга Белова", "Тимур Касымов", "Жанна Абенова", "Алексей Романенко",
  ];
  const customers: { id: string }[] = [];
  for (const [i, name] of customerSeeds.entries())
    customers.push(await db.customer.create({ data: { organizationId, name, phone: `+7700000000${i + 1}`, createdAt: moment(200 - i * 12) } }));

  const vehicleSeeds: [number, string, string, number, string, string | null, number][] = [
    [0, "Toyota", "Camry", 2019, "123ABC02", "JTNB11HK000000001", 124500],
    [1, "Hyundai", "Tucson", 2021, "456DEF02", "TMAJ3813000000002", 58300],
    [2, "Kia", "Rio", 2018, "789KLM02", null, 142000],
    [3, "Lexus", "RX 350", 2017, "001AAA01", "JTJBZMCA000000004", 167800],
    [4, "Chevrolet", "Cobalt", 2022, "234BCD02", null, 46200],
    [5, "Volkswagen", "Polo", 2020, "567EFG16", "XW8ZZZ61000000006", 73900],
    [6, "Nissan", "X-Trail", 2016, "890HKM13", null, 189400],
    [7, "Skoda", "Octavia", 2019, "345NPR02", "TMBAG7NE000000008", 97600],
    [8, "Mitsubishi", "Outlander", 2018, "678RST09", null, 118200],
    [0, "Toyota", "Land Cruiser Prado", 2020, "912TUK02", "JTEBR3FJ000000010", 81500],
  ];
  const vehicles: Awaited<ReturnType<typeof db.vehicle.create>>[] = [];
  for (const [i, [owner, make, model, year, plate, vin, mileage]] of vehicleSeeds.entries()) {
    const vehicle = await db.vehicle.create({
      data: { organizationId, customerId: customers[owner]!.id, make, model, year, plate, vin, mileage, createdAt: moment(i < 8 ? 190 - i * 9 : 9 - i) },
    });
    vehicles.push(vehicle);
  }

  const log = (action: string, entityType: string, entityId: string, summary: string, at: Date, actorType: "USER" | "CLIENT" = "USER") =>
    db.auditLog.create({ data: { organizationId, actorType, userId: actorType === "USER" ? users[0]!.id : null, action, entityType, entityId, summary, createdAt: at } });

  const pads: DefectSeed = {
    category: "BRAKES", item: "brakes.pads_front", title: "Износ передних тормозных колодок", severity: "HIGH",
    description: "Остаток накладки около 2 мм. Тормозной путь увеличивается, может повредиться диск.",
    recommendation: "Заменить передние колодки и проверить диски", cost: 28000, photos: ["brake"],
  };
  const tread: DefectSeed = {
    category: "WHEELS", item: "wheels.tread", title: "Неравномерный износ шин", severity: "MEDIUM",
    description: "Середина протектора стёрта сильнее краёв.", recommendation: "Заменить пару шин и выставить давление", cost: 90000, photos: ["tire"],
  };
  const fluid: DefectSeed = {
    category: "BRAKES", item: "brakes.fluid", title: "Старая тормозная жидкость", severity: "MEDIUM",
    description: "Жидкость потемнела.", recommendation: "Заменить тормозную жидкость с прокачкой", cost: 12000,
  };
  const leak: DefectSeed = {
    category: "ENGINE", item: "engine.leaks", title: "Течь масла из-под поддона", severity: "HIGH",
    description: "Следы масла на защите и поддоне.", recommendation: "Заменить прокладку поддона", cost: 35000, photos: ["leak"],
  };
  const shock: DefectSeed = {
    category: "SUSPENSION", item: "suspension.shocks", title: "Течь передних амортизаторов", severity: "HIGH",
    description: "Амортизаторы в масле, на кочках машину раскачивает.", recommendation: "Заменить передние амортизаторы парой", cost: 96000, photos: ["shock"],
  };
  const battery: DefectSeed = {
    category: "ELECTRICS", item: "electrics.battery", title: "Окисление клемм аккумулятора", severity: "LOW",
    description: "Белый налёт на плюсовой клемме.", recommendation: "Зачистить клеммы и проверить ёмкость", cost: 4000, photos: ["battery"],
  };

  const inspections: InspectionSeed[] = [
    { vehicle: 4, ago: 124, mileage: 39800, master: "Сергей Ким", workAgo: 122, viewed: true,
      defects: [{ ...fluid, decision: "APPROVED", done: { parts: "Тормозная жидкость DOT 4, 1 л", cost: 12000 } }] },
    { vehicle: 6, ago: 63, mileage: 187100, master: "Арман Жумабеков", workAgo: 60, viewed: true,
      defects: [
        { ...shock, decision: "APPROVED", done: { parts: "Амортизаторы передние, 2 шт.; опоры стоек, 2 шт.", cost: 104000 } },
        { ...battery, decision: "APPROVED", done: { parts: "Смазка для клемм", cost: 4000 } },
      ] },
    { vehicle: 2, ago: 41, mileage: 139600, master: "Сергей Ким", workAgo: 38, viewed: true,
      defects: [{ ...pads, decision: "APPROVED", done: { parts: "Колодки передние, комплект", cost: 27500 } }, { ...tread, decision: "DECLINED" }] },
    { vehicle: 3, ago: 9, mileage: 167800, master: "Сергей Ким", viewed: true, comment: "Машина в хорошем состоянии, но течь масла лучше не откладывать.",
      defects: [{ ...leak, decision: "APPROVED" }, { ...battery, decision: "DECLINED" }] },
    { vehicle: 1, ago: 5, mileage: 58300, master: "Арман Жумабеков", viewed: true,
      defects: [{ ...fluid, decision: "APPROVED" }, { ...tread, severity: "LOW", decision: "POSTPONED" }] },
    { vehicle: 4, ago: 3, mileage: 46200, master: "Арман Жумабеков", defects: [battery, pads] },
    { vehicle: 0, ago: 2, mileage: 124500, master: "Сергей Ким", viewed: true,
      comment: "Перед дальней поездкой советую заменить колодки. Остальное можно запланировать на следующий визит.",
      defects: [pads, fluid, tread] },
    { vehicle: 7, ago: 1, mileage: 97600, master: "Сергей Ким", comment: "Замечаний нет. Следующий осмотр через 10 000 км.", defects: [] },
    { vehicle: 5, ago: 0, mileage: 73900, master: "Сергей Ким", draft: true, defects: [shock] },
  ];

  let number = 0;
  for (const seed of inspections) {
    number += 1;
    const vehicle = vehicles[seed.vehicle]!;
    const at = moment(seed.ago);
    const name = `${vehicle.make} ${vehicle.model}, ${formatPlate(vehicle.plate)}`;
    const inspection = await db.inspection.create({
      data: {
        organizationId, vehicleId: vehicle.id, number, date: day(seed.ago), mileage: seed.mileage, masterName: seed.master,
        comment: seed.comment ?? null, createdAt: at, createdById: users[1]!.id,
        status: seed.draft ? "DRAFT" : "PUBLISHED",
        publicToken: seed.draft ? null : createToken(),
        publishedAt: seed.draft ? null : at,
        viewedAt: seed.viewed ? moment(seed.ago, 14) : null,
      },
    });

    const flagged = new Map(seed.defects.map((d) => [d.item, d.severity === "HIGH" || d.severity === "CRITICAL" ? "REPAIR" : "ATTENTION"] as const));
    let position = 0;
    await db.inspectionItem.createMany({
      data: CHECKLIST.flatMap((g) => g.items.map((item) => {
        // В черновике проверены только первые разделы
        const status: ItemStatus = flagged.get(item.key) ?? (seed.draft && position > 16 ? "NOT_CHECKED" : item.key === "wheels.spare" ? "NOT_CHECKED" : "OK");
        return { organizationId, inspectionId: inspection.id, category: g.category, key: item.key, name: item.name, status, position: position++ };
      })),
    });

    const work: { recommendationId: string; title: string; parts: string; cost: number }[] = [];
    for (const d of seed.defects) {
      const defect = await db.defect.create({
        data: { organizationId, inspectionId: inspection.id, category: d.category, title: d.title, description: d.description, severity: d.severity, createdAt: at },
      });
      const decidedAt = d.decision ? moment(seed.ago, 16) : null;
      const recommendation = await db.recommendation.create({
        data: { organizationId, inspectionId: inspection.id, defectId: defect.id, text: d.recommendation, estimatedCost: d.cost ?? null, decision: d.decision ?? null, decidedAt },
      });
      if (d.decision) {
        await db.approval.create({
          data: { organizationId, recommendationId: recommendation.id, decision: d.decision, textSnapshot: `${d.title}. ${d.recommendation}`, costSnapshot: d.cost ?? null, createdAt: decidedAt! },
        });
        await log("approval.recorded", "Inspection", inspection.id, `Клиент: ${DECISION_LABELS[d.decision].toLowerCase()} — «${d.title}», ${formatPlate(vehicle.plate)}`, decidedAt!, "CLIENT");
      }
      if (d.done) work.push({ recommendationId: recommendation.id, title: d.recommendation, ...d.done });
      for (const key of d.photos ?? []) {
        const image = await processImage(await (await import("sharp")).default(Buffer.from(DEMO_PHOTOS[key])).jpeg().toBuffer(), { maxSide: 1200, format: "jpg" });
        const storageKey = newStorageKey(organizationId, "jpg");
        await storage.put(storageKey, image.data);
        await db.attachment.create({
          data: { organizationId, kind: "DEFECT_PHOTO", defectId: defect.id, storageKey, mimeType: image.mimeType, size: image.data.length, width: image.width, height: image.height },
        });
      }
    }

    await log(seed.draft ? "inspection.created" : "inspection.published", "Inspection", inspection.id,
      seed.draft ? `Начата диагностика №${number}: ${name}` : `Опубликован отчёт №${number}: ${name}`, at);
    let lastVisit = day(seed.ago);
    if (work.length && seed.workAgo !== undefined) {
      const order = await db.workOrder.create({
        data: { organizationId, vehicleId: vehicle.id, performedAt: day(seed.workAgo), mileage: seed.mileage + 150, createdAt: moment(seed.workAgo, 17), createdById: users[2]!.id },
      });
      await db.workOrderItem.createMany({ data: work.map((w, i) => ({ ...w, organizationId, workOrderId: order.id, position: i })) });
      await log("workorder.created", "Vehicle", vehicle.id, `Выполнены работы (${work.length}): ${name}`, moment(seed.workAgo, 17));
      lastVisit = day(seed.workAgo);
    }
    if (!seed.draft) {
      const current = await db.vehicle.findUniqueOrThrow({ where: { id: vehicle.id } });
      if (!current.lastVisitAt || current.lastVisitAt < lastVisit) await db.vehicle.update({ where: { id: vehicle.id }, data: { lastVisitAt: lastVisit } });
    }
  }
  await db.organization.update({ where: { id: organizationId }, data: { inspectionSeq: number } });

  // Обычное обслуживание без диагностики
  const outlander = vehicles[8]!;
  const order = await db.workOrder.create({
    data: { organizationId, vehicleId: outlander.id, performedAt: day(19), mileage: 118200, comment: "Следующая замена масла на 126 000 км", createdById: users[2]!.id, createdAt: moment(19) },
  });
  await db.workOrderItem.createMany({
    data: [{ organizationId, workOrderId: order.id, position: 0, title: "Замена масла и фильтров", parts: "Масло 5W-30, 4,3 л; масляный и воздушный фильтры", cost: 32000 }],
  });
  await db.vehicle.update({ where: { id: outlander.id }, data: { lastVisitAt: day(19) } });
  for (const v of vehicles.slice(8)) await log("vehicle.created", "Vehicle", v.id, `Добавлен автомобиль ${v.make} ${v.model}, ${formatPlate(v.plate)}`, v.createdAt);

  console.log(`Демо готово: «${org.name}», клиентов ${customers.length}, автомобилей ${vehicles.length}, диагностик ${number}.`);
  console.log(`Вход по паролю: owner${DOMAIN} / ${DEMO_PASSWORD}`);
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => db.$disconnect());
