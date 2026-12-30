import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import toast from "react-hot-toast";
import { Field, Select, inputClass } from "./Field.jsx";
import { FileUpload } from "./FileUpload.jsx";
import { Button } from "../common/ui.jsx";
import { Modal } from "../common/Modal.jsx";
import { toPaise } from "../../utils/money.js";
import { getErrorMessage } from "../../services/api.js";

const MONEY = /^\d+(\.\d{0,2})?$/;

// Builds a Zod rule for one field definition
const ruleFor = (field) => {
  const required = field.required !== false;
  if (field.type === "checkbox") return z.boolean();
  if (field.type === "file") return z.string().optional();
  let rule = z.string().trim();
  if (field.type === "money") {
    rule = rule.refine((v) => (!required && v === "") || (MONEY.test(v) && (field.allowZero || toPaise(v) > 0)), "Enter a valid amount");
  } else if (field.type === "number") {
    rule = rule.refine((v) => (!required && v === "") || (v !== "" && !Number.isNaN(Number(v)) && (field.min === undefined || Number(v) >= field.min) && (field.max === undefined || Number(v) <= field.max)), "Enter a valid number");
  } else if (required) {
    rule = rule.min(1, `${field.label} is required`);
  }
  if (field.pattern) rule = rule.refine((v) => field.pattern.test(v), field.patternMessage || "Invalid value");
  return rule;
};

// Converts form strings into API values
export const toPayload = (fields, values) => {
  const payload = {};
  for (const field of fields) {
    const value = values[field.name];
    if (field.hidden?.(values)) continue;
    if (value === "" || value === undefined) {
      if (field.keepEmpty) payload[field.name] = "";
      continue;
    }
    if (field.type === "money") payload[field.name] = toPaise(value);
    else if (field.type === "number") payload[field.name] = Number(value);
    else payload[field.name] = value;
  }
  return payload;
};

export const useAppForm = (fields, defaults = {}) => {
  const shape = Object.fromEntries(fields.map((field) => [field.name, field.hidden ? z.any() : ruleFor(field)]));
  const schema = z.object(shape).superRefine((values, ctx) => {
    for (const field of fields) {
      if (!field.hidden || field.hidden(values)) continue;
      const result = ruleFor(field).safeParse(values[field.name]);
      if (!result.success) ctx.addIssue({ code: "custom", path: [field.name], message: result.error.issues[0].message });
    }
  });
  const defaultValues = Object.fromEntries(fields.map((field) => {
    const value = defaults[field.name] ?? field.default ?? (field.type === "checkbox" ? false : "");
    return [field.name, field.type === "checkbox" ? Boolean(value) : String(value)];
  }));
  return useForm({ resolver: zodResolver(schema), defaultValues });
};

const PasswordInput = (props) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input type={visible ? "text" : "password"} className={`${inputClass} pr-10`} {...props} />
      <button type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-stone-400 hover:text-stone-700">
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
};

// Renders a list of field definitions. A label may depend on the other values.
export const FormFields = ({ form, fields }) => {
  const values = form.watch();
  const { errors } = form.formState;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.filter((field) => !field.hidden?.(values)).map((field) => {
        const span = field.full ? "sm:col-span-2" : "";
        const error = errors[field.name]?.message;
        const register = form.register(field.name, { onChange: (e) => field.onChange?.(e.target.value, form.setValue) });
        if (field.type === "checkbox") {
          return (
            <label key={field.name} className={`flex items-center gap-2 text-sm text-stone-700 ${span || "sm:col-span-2"}`}>
              <input type="checkbox" className="size-4 accent-brand-600" {...register} /> {field.label}
            </label>
          );
        }
        if (field.type === "file") {
          return <FileUpload key={field.name} label={field.label} className="sm:col-span-2" onUploaded={(id) => form.setValue(field.name, id)} />;
        }
        const options = typeof field.options === "function" ? field.options(values) : field.options;
        return (
          <Field key={field.name} label={typeof field.label === "function" ? field.label(values) : field.label} error={error} hint={field.hint} className={span}>
            {field.type === "select" ? (
              <Select options={options} placeholder={field.placeholder ?? (field.required === false ? "None" : "Select")} {...register} />
            ) : field.type === "textarea" ? (
              <textarea rows={field.rows || 2} className={inputClass} {...register} />
            ) : field.type === "password" ? (
              <PasswordInput autoComplete={field.autoComplete} {...register} />
            ) : (
              <input
                type={field.type === "money" || field.type === "number" ? "text" : field.type || "text"}
                inputMode={field.type === "money" || field.type === "number" ? "decimal" : undefined}
                placeholder={field.placeholder ?? (field.type === "money" ? "0.00" : undefined)}
                list={field.suggestions ? `${field.name}-list` : undefined}
                autoComplete={field.autoComplete}
                className={inputClass}
                {...register}
              />
            )}
            {field.suggestions && (
              <datalist id={`${field.name}-list`}>
                {(typeof field.suggestions === "function" ? field.suggestions(values) : field.suggestions).map((s) => <option key={s} value={s} />)}
              </datalist>
            )}
          </Field>
        );
      })}
    </div>
  );
};

// A complete form with submit handling and toast feedback
export const AppForm = ({ fields, defaults, onSubmit, submitLabel = "Save", success, onCancel, children, block }) => {
  const form = useAppForm(fields, defaults);
  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit(toPayload(fields, values), values);
      if (success) toast.success(success);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  });
  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <FormFields form={form} fields={fields} />
      {typeof children === "function" ? children(form.watch()) : children}
      <div className="flex justify-end gap-2">
        {onCancel && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" loading={form.formState.isSubmitting} className={block ? "w-full" : ""}>{submitLabel}</Button>
      </div>
    </form>
  );
};

export const FormModal = ({ open, title, onClose, onSubmit, wide, ...props }) => (
  <Modal open={open} title={title} onClose={onClose} wide={wide}>
    {open && <AppForm {...props} onCancel={onClose} onSubmit={async (payload, values) => { await onSubmit(payload, values); onClose(); }} />}
  </Modal>
);
