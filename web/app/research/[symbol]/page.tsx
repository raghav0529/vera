import type { Metadata } from "next";
import { Suspense } from "react";
import { ResearchView } from "@/components/research/ResearchView";
import { LoadingBlock } from "@/components/ui";

export const metadata: Metadata = { title: "Research" };

export default function ResearchSymbolPage({ params }: { params: Promise<{ symbol: string }> }) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      {params.then(({ symbol }) => (
        <ResearchView symbol={symbol} />
      ))}
    </Suspense>
  );
}
