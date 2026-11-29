import Link from "next/link";
import { PageHeader } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" />
      <div className="px-4 pt-3">
        <div className="sheet p-5">
          <p className="measure text-body text-ink-2">
            There is nothing at this address. The brief, the alerts, the portfolio and research are all one tap away below.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/" className="press btn btn-primary">
              Open the brief
            </Link>
            <Link href="/research" className="press btn btn-line">
              Research a company
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
