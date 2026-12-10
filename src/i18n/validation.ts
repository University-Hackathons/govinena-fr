"use client";

import { useTranslations } from "next-intl";
import { validationKeys } from "./validation-keys";


export function useValidationMessage() {
  const t = useTranslations("validation");
  return (message: string | undefined) => {
    if (!message) return undefined;
    const key = validationKeys[message];
    return key && t.has(key) ? t(key) : message;
  };
}
