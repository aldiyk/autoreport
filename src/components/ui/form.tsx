"use client";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { createContext, startTransition, useActionState, useContext, useEffect, useId, useRef, type ComponentProps, type ReactNode } from "react";
import type { FormState } from "@/server/action";
import { buttonClass, cn } from "./styles";
import { useToast } from "./toast";

type FormContextValue = { pending: boolean; errors: Record<string, string> };
const FormContext = createContext<FormContextValue>({ pending: false, errors: {} });

/**
 * Форма поверх server action. Отправляем сами, чтобы React не очищал поля
 * после ошибки и мастеру не пришлось вводить всё заново.
 */
export function ActionForm({
  action, children, className,
}: { action: (state: FormState, data: FormData) => Promise<FormState>; children: ReactNode; className?: string }) {
  const [state, dispatch, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  const toast = useToast();

  useEffect(() => {
    if (state.success) toast(state.success);
    if (state.error) form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.focus();
  }, [state, toast]);

  return (
    <FormContext.Provider value={{ pending, errors: state.fields ?? {} }}>
      <form
        ref={form}
        method="post"
        noValidate
        className={className}
        onSubmit={(event) => {
          event.preventDefault();
          if (pending) return;
          const data = new FormData(event.currentTarget);
          startTransition(() => dispatch(data));
        }}
      >
        {state.error && (
          <div role="alert" tabIndex={-1} className="col-span-full flex items-start gap-2 rounded-md bg-bad-soft px-3 py-2.5 text-bad">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{state.error}</span>
          </div>
        )}
        {children}
      </form>
    </FormContext.Provider>
  );
}

export function SubmitButton({ children, variant = "primary", size = "md", className }: { children: ReactNode; variant?: Parameters<typeof buttonClass>[0]; size?: Parameters<typeof buttonClass>[1]; className?: string }) {
  const { pending } = useContext(FormContext);
  return (
    <button type="submit" disabled={pending} className={buttonClass(variant, size, className)}>
      {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

type FieldProps = { name: string; label: ReactNode; hint?: string; optional?: boolean; className?: string };

function Field({ name, label, hint, optional, className, id, children }: FieldProps & { id: string; children: (props: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode }) {
  const { errors } = useContext(FormContext);
  const error = errors[name];
  const describedBy = error || hint ? `${id}-note` : undefined;
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1.5 flex justify-between gap-2 text-[13px] font-medium">
        <span>{label}</span>
        {optional && <span className="font-normal text-faint">необязательно</span>}
      </label>
      {children({ id, "aria-invalid": !!error, "aria-describedby": describedBy })}
      {(error || hint) && (
        <p id={describedBy} className={cn("mt-1 text-[12px]", error ? "text-bad" : "text-faint")}>{error ?? hint}</p>
      )}
    </div>
  );
}

export function TextField({ label, hint, optional, className, ...input }: FieldProps & ComponentProps<"input">) {
  const id = useId();
  return (
    <Field name={input.name!} label={label} hint={hint} optional={optional} className={className} id={id}>
      {(a11y) => <input {...input} {...a11y} className="control" />}
    </Field>
  );
}

export function TextareaField({ label, hint, optional, className, ...input }: FieldProps & ComponentProps<"textarea">) {
  const id = useId();
  return (
    <Field name={input.name!} label={label} hint={hint} optional={optional} className={className} id={id}>
      {(a11y) => <textarea rows={3} {...input} {...a11y} className="control" />}
    </Field>
  );
}

export function SelectField({ label, hint, optional, className, children, ...input }: FieldProps & ComponentProps<"select">) {
  const id = useId();
  return (
    <Field name={input.name!} label={label} hint={hint} optional={optional} className={className} id={id}>
      {(a11y) => <select {...input} {...a11y} className="control">{children}</select>}
    </Field>
  );
}

export function CheckboxField({ name, label, hint, defaultChecked }: { name: string; label: string; hint?: string; defaultChecked?: boolean }) {
  const { errors } = useContext(FormContext);
  return (
    <label className="flex cursor-pointer items-start gap-3 py-1">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} aria-invalid={!!errors[name]} className="mt-0.5 size-4 shrink-0 accent-accent" />
      <span>
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-[12px] text-faint">{hint}</span>}
        {errors[name] && <span className="block text-[12px] text-bad">{errors[name]}</span>}
      </span>
    </label>
  );
}
