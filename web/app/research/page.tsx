import type { Metadata } from "next";
import { TabPager } from "@/components/TabPager";

export const metadata: Metadata = { title: "Research" };

export default function ResearchPage() {
  return <TabPager initial={3} />;
}
