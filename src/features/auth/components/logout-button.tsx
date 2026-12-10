"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { logout } from "../actions";
import { useTranslations } from "next-intl";
export function LogoutButton() {
    const [state, action, pending] = useActionState(logout, {});
    const t = useTranslations("shell");
    return <form action={action} className="w-full space-y-2 p-2">
    <Button variant="outline" type="submit" className="w-full" disabled={pending}>{pending ? t("signingOut") : t("signOut")}</Button>
    {state.error && <p role="alert" className="text-xs text-destructive">{state.error}</p>}
  </form>;
}
