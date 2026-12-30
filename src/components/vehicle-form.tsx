"use client";
import { useState } from "react";
import { saveVehicle } from "@/app/(cabinet)/vehicles/actions";
import { formatPhone, formatPlate } from "@/lib/format";
import { ActionForm, SelectField, SubmitButton, TextField } from "./ui/form";
import { cn } from "./ui/styles";

const MAKES = ["Toyota", "Hyundai", "Kia", "Chevrolet", "Lexus", "Volkswagen", "Skoda", "Nissan", "Mitsubishi", "Renault", "Lada", "BMW", "Mercedes-Benz", "Audi", "Subaru", "Mazda", "Honda", "Ford", "Geely", "Chery", "Haval", "Changan", "JAC", "Exeed", "Jetour"];

export type VehicleFormValue = { id: string; make: string; model: string; year: number; plate: string; vin: string | null; mileage: number; customerId: string };

export function VehicleForm({
  vehicle, customers, defaultCustomerId, next, submitLabel,
}: {
  vehicle?: VehicleFormValue;
  customers: { id: string; name: string; phone: string }[];
  defaultCustomerId?: string;
  next?: "inspection";
  submitLabel: string;
}) {
  const [mode, setMode] = useState<"existing" | "new">(customers.length ? "existing" : "new");
  return (
    <ActionForm action={saveVehicle.bind(null, vehicle?.id ?? null, next ?? null)} className="grid gap-4 sm:grid-cols-2">
      <TextField name="make" label="Марка" list="makes" autoComplete="off" placeholder="Toyota" defaultValue={vehicle?.make} />
      <datalist id="makes">{MAKES.map((m) => <option key={m} value={m} />)}</datalist>
      <TextField name="model" label="Модель" autoComplete="off" placeholder="Camry" defaultValue={vehicle?.model} />
      <TextField name="plate" label="Госномер" autoComplete="off" autoCapitalize="characters" placeholder="123 ABC 02" defaultValue={vehicle ? formatPlate(vehicle.plate) : ""} />
      <TextField name="year" label="Год выпуска" inputMode="numeric" maxLength={4} placeholder="2019" defaultValue={vehicle?.year} />
      <TextField name="mileage" label="Пробег, км" inputMode="numeric" placeholder="85 000" defaultValue={vehicle?.mileage} />
      <TextField name="vin" label="VIN" optional autoComplete="off" autoCapitalize="characters" maxLength={20} defaultValue={vehicle?.vin ?? ""} />

      <fieldset className="col-span-full mt-1 border-t border-line pt-4">
        <legend className="sr-only">Владелец</legend>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">Владелец</span>
          {!vehicle && customers.length > 0 && (
            <span className="inline-flex rounded-md bg-sunken p-0.5 text-[13px]">
              {([["existing", "Из списка"], ["new", "Новый клиент"]] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}
                  className={cn("h-8 rounded-sm px-3", mode === value ? "bg-surface font-medium shadow-sm" : "text-muted")}>
                  {label}
                </button>
              ))}
            </span>
          )}
        </div>
        <input type="hidden" name="ownerMode" value={mode} />
        {mode === "existing" ? (
          <SelectField name="customerId" label="Клиент" defaultValue={vehicle?.customerId ?? defaultCustomerId ?? ""}>
            <option value="" disabled>Выберите клиента</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}, {formatPhone(c.phone)}</option>)}
          </SelectField>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="ownerName" label="Имя клиента" autoComplete="off" />
            <TextField name="ownerPhone" label="Телефон клиента" type="tel" inputMode="tel" placeholder="+7 701 123-45-67" />
          </div>
        )}
      </fieldset>

      <div className="col-span-full flex justify-end pt-1">
        <SubmitButton size="lg">{submitLabel}</SubmitButton>
      </div>
    </ActionForm>
  );
}
