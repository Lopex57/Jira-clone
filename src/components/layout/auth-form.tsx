"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useForm, type FieldValues } from "react-hook-form";
import type { z } from "zod";
import { Button, Field } from "@/components/ui/kit";
import { api } from "@/lib/api";

type Input = { name: string; label: string; type?: string; autoComplete?: string; hint?: string };

/** Formulário único para entrada, cadastro, recuperação e convite. */
export function AuthForm({ title, text, inputs, schema, submit, path, extra, onDone, footer }: {
  title: string; text?: string; inputs: Input[]; schema: z.ZodType<FieldValues, FieldValues>; submit: string; path: string; extra?: object; onDone?: (result: unknown) => void; footer?: ReactNode;
}) {
  const router = useRouter();
  const [failure, setFailure] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) });
  const send = handleSubmit(async (values) => {
    setFailure("");
    try {
      const result = await api("POST", path, { ...values, ...extra });
      if (onDone) onDone(result);
      else {
        router.replace("/");
        router.refresh();
      }
    } catch (e) {
      setFailure((e as Error).message);
    }
  });
  return (
    <form onSubmit={send} noValidate className="space-y-4">
      <div><h1 className="text-xl">{title}</h1>{text && <p className="mt-1 text-soft">{text}</p>}</div>
      {failure && <p role="alert" className="rounded-md bg-[#fbeae8] px-3 py-2 text-rust">{failure}</p>}
      {inputs.map((i) => (
        <Field key={i.name} label={i.label} hint={i.hint} error={errors[i.name]?.message as string}>
          {(p) => <input {...p} {...register(i.name)} type={i.type ?? "text"} autoComplete={i.autoComplete} className="field py-2" />}
        </Field>
      ))}
      <Button type="submit" variant="primary" loading={isSubmitting} className="h-10 w-full">{submit}</Button>
      {footer && <div className="flex flex-wrap justify-between gap-2 text-sm [&_a]:text-plum [&_a]:underline">{footer}</div>}
    </form>
  );
}
