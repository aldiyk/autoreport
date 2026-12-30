"use server";
import { redirect } from "next/navigation";
import { customerSchema } from "@/lib/validation";
import { formObject, parseInput, runAction, type FormState } from "@/server/action";
import { requireSession } from "@/server/auth/session";
import { assertId } from "@/server/ids";
import { createCustomer, updateCustomer } from "@/server/services/customers";

export async function saveCustomer(id: string | null, _: FormState, data: FormData): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    const input = parseInput(customerSchema, formObject(data));
    if (id !== null) {
      await updateCustomer(session, assertId(id), input);
      redirect(`/customers/${id}?flash=saved`);
    }
    const customer = await createCustomer(session, input);
    redirect(`/customers/${customer.id}?flash=customer`);
  });
}
