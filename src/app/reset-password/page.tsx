import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingState } from "@/components/states/loading-state";
import { AuthPage } from "@/features/auth/components/auth-page";
export const metadata: Metadata = { title: "Choose a new password", alternates: { canonical: "/reset-password" }, robots: { index: false, follow: false } };

export default function Page({ searchParams }: {
    searchParams: Promise<{
        error?: string;
    }>;
}) {
    return <Suspense fallback={<LoadingState label="Loading your account…" className="min-h-screen" />}><AuthPage mode="reset-password" searchParams={searchParams}/></Suspense>;
}
