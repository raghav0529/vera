import type { Metadata } from "next";
import { TabPager } from "@/components/TabPager";

export const metadata: Metadata = { title: "Portfolio" };

export default function PortfolioPage() {
  return <TabPager initial={2} />;
}
