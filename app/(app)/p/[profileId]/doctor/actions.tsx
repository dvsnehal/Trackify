"use client";

import { buttonClass } from "@/components/ui";
import { Icon } from "@/components/icon";

// Print (or "Save as PDF" from the print dialog), and the phone's share sheet where supported.
export function SheetActions({ shareText, title }: { shareText: string; title: string }) {
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  return (
    <div className="no-print flex flex-wrap gap-3">
      <button type="button" className={buttonClass("primary")} onClick={() => window.print()}><Icon name="print" />Print or save as PDF</button>
      {canShare && shareText && (
        <button type="button" className={buttonClass("secondary")} onClick={() => navigator.share({ title, text: shareText }).catch(() => {})}><Icon name="share" />Share as text</button>
      )}
    </div>
  );
}
