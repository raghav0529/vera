import type { Metadata } from "next";
import { TabPager } from "@/components/TabPager";

export const metadata: Metadata = { title: "Alerts" };

export default function AlertsPage() {
  return <TabPager initial={1} />;
}
