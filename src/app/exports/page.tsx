"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FORMATS } from "@/lib/brand";
import type { FormatKey } from "@/lib/types";

type ExportRow = {
  id: number;
  publicationId: number | null;
  publicationTitle: string;
  format: string;
  kind: string;
  fileName: string;
  pageCount: number;
  width: number;
  height: number;
  createdAt: string;
};

const KIND_LABEL: Record<string, string> = {
  "png-set": "PNG set",
  png: "Single PNG",
  pdf: "Print PDF",
  zip: "ZIP archive",
  caption: "Captions",
};

export default function ExportHistoryPage() {
  const [rows, setRows] = useState<ExportRow[] | null>(null);

  useEffect(() => {
    fetch("/api/exports", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setRows(d.exports ?? []));
  }, []);

  return (
    <div className="mx-auto max-w-[1300px] px-4 lg:px-8 py-10">
      <div className="border-b app-rule pb-6">
        <div className="eyebrow">Export History</div>
        <h1 className="display mt-2 text-[56px] leading-[0.92]">What left the studio</h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-black/70">
          Files prepared from your publications, with format, page count and dimensions. Your browser controls where they’re saved.
        </p>
      </div>

      {rows === null && <div className="py-16 text-center text-sm text-black/50">Loading…</div>}
      {rows && rows.length === 0 && (
        <div className="mt-10 border app-rule p-10 text-center text-[14px] text-black/60">
          No exports yet. Approve an issue and download a package from its export page.
        </div>
      )}
      {rows && rows.length > 0 && (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-black/30 text-left">
                <th className="py-2 pr-4 eyebrow">Date</th>
                <th className="py-2 pr-4 eyebrow">Publication</th>
                <th className="py-2 pr-4 eyebrow">Format</th>
                <th className="py-2 pr-4 eyebrow">Package</th>
                <th className="py-2 pr-4 eyebrow">Pages</th>
                <th className="py-2 pr-4 eyebrow">Size</th>
                <th className="py-2 eyebrow">File</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b app-rule align-top">
                  <td className="py-3 pr-4 whitespace-nowrap text-black/65">{new Date(r.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</td>
                  <td className="py-3 pr-4">
                    {r.publicationId ? <Link href={`/publications/${r.publicationId}/export`} className="font-semibold underline underline-offset-2">{r.publicationTitle}</Link> : r.publicationTitle}
                  </td>
                  <td className="py-3 pr-4">{FORMATS[r.format as FormatKey]?.label ?? r.format}</td>
                  <td className="py-3 pr-4">{KIND_LABEL[r.kind] ?? r.kind}</td>
                  <td className="py-3 pr-4">{r.pageCount}</td>
                  <td className="py-3 pr-4 whitespace-nowrap">{r.width && r.height ? `${r.width} × ${r.height}` : "—"}</td>
                  <td className="py-3 break-all text-black/60">{r.fileName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
