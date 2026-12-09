import { Suspense } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { RecordDetail } from "@/features/decision-history/components/record-detail";
import { LoadingState } from "@/components/states/loading-state";

export const metadata = { title: "Decision record" };

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  return <RecordDetail id={id} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<LoadingState label="Loading history record…" />}><Detail params={params} /></Suspense>;
}
