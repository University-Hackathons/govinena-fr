import type { Metadata } from "next";
import { HistoryPage } from "@/features/decision-history/components/history-page";

export const metadata: Metadata = { title: "Decision history" };

export default function Page() {
  return <HistoryPage />;
}
