import type { Metadata } from "next";
import { Suspense } from "react";
import { CompanyView } from "@/components/company/CompanyView";
import { LoadingBlock } from "@/components/ui";

export const metadata: Metadata = { title: "Company" };

export default function CompanyPage({ params }: { params: Promise<{ symbol: string }> }) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      {params.then(({ symbol }) => (
        <CompanyView symbol={symbol} />
      ))}
    </Suspense>
  );
}
