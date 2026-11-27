import Link from "next/link";
import { PageHeader } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <PageHeader eyebrow="Not found" />
      <div className="px-4 pt-3">
        <div className="hero px-5 pb-5 pt-6">
          <h1 className="text-[28px] font-extrabold leading-[1.1]">Nothing here.</h1>
          <p className="mt-2 text-[15px] text-ink-2">That page doesn’t exist. Your brief does.</p>
          <Link href="/" className="press btn btn-ink mt-5">
            Back to the brief
          </Link>
        </div>
      </div>
    </>
  );
}
