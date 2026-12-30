import type { SystemCategory } from "@/generated/prisma/enums";

type ChecklistGroup = { category: SystemCategory; items: { key: string; name: string }[] };

const group = (category: SystemCategory, items: [string, string][]): ChecklistGroup => ({
  category,
  items: items.map(([key, name]) => ({ key: `${category.toLowerCase()}.${key}`, name })),
});

/** Шаблон осмотра. Пункты копируются в диагностику, поэтому правки не меняют старые отчёты. */
export const CHECKLIST: ChecklistGroup[] = [
  group("ENGINE", [
    ["oil", "Уровень и состояние масла"],
    ["leaks", "Течи масла и жидкостей"],
    ["belts", "Приводные ремни и ролики"],
    ["noise", "Холостой ход и посторонние шумы"],
    ["air_filter", "Воздушный фильтр"],
    ["mounts", "Опоры двигателя"],
  ]),
  group("TRANSMISSION", [
    ["fluid", "Трансмиссионная жидкость"],
    ["shifting", "Переключение передач"],
    ["clutch", "Сцепление или гидротрансформатор"],
    ["seals", "Течи коробки и сальников"],
    ["cv_joints", "Приводы и ШРУСы"],
  ]),
  group("BRAKES", [
    ["pads_front", "Передние колодки"],
    ["pads_rear", "Задние колодки"],
    ["discs", "Тормозные диски и барабаны"],
    ["fluid", "Тормозная жидкость"],
    ["hoses", "Шланги и трубки"],
    ["parking", "Стояночный тормоз"],
  ]),
  group("SUSPENSION", [
    ["shocks", "Амортизаторы и стойки"],
    ["springs", "Пружины"],
    ["bushings", "Рычаги и сайлентблоки"],
    ["ball_joints", "Шаровые опоры"],
    ["stabilizer", "Стойки и втулки стабилизатора"],
  ]),
  group("STEERING", [
    ["rack", "Рулевая рейка"],
    ["tie_rods", "Тяги и наконечники"],
    ["play", "Люфт рулевого колеса"],
    ["power", "Усилитель руля"],
  ]),
  group("ELECTRICS", [
    ["battery", "Аккумулятор"],
    ["charging", "Генератор и зарядка"],
    ["starter", "Стартер"],
    ["lights", "Внешние световые приборы"],
    ["dashboard", "Индикаторы на панели приборов"],
  ]),
  group("COOLING", [
    ["coolant", "Уровень и состояние антифриза"],
    ["radiator", "Радиатор и патрубки"],
    ["fan", "Вентилятор охлаждения"],
    ["thermostat", "Термостат и температурный режим"],
    ["pump", "Водяной насос"],
  ]),
  group("BODY", [
    ["paint", "Лакокрасочное покрытие"],
    ["corrosion", "Коррозия кузова и днища"],
    ["glass", "Стёкла и зеркала"],
    ["wipers", "Щётки стеклоочистителей"],
    ["doors", "Двери, замки и уплотнители"],
  ]),
  group("WHEELS", [
    ["tread", "Глубина протектора"],
    ["pressure", "Давление в шинах"],
    ["damage", "Повреждения шин"],
    ["rims", "Колёсные диски"],
    ["bearings", "Ступичные подшипники"],
    ["spare", "Запасное колесо"],
  ]),
];

export const CATEGORY_ORDER: SystemCategory[] = CHECKLIST.map((g) => g.category);
