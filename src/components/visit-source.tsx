"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { captureSource } from "@/lib/inquiry-tracking";

export function VisitSource() {
  const pathname = usePathname();
  const search = useSearchParams();
  useEffect(() => { captureSource(); }, [pathname, search]);
  useEffect(() => {
    // The GTM chat widget mounts after hydration and requires its original field names.
    const assignIds = () => {
      const form = document.getElementById("xhl_chat_form");
      for (const [field, name] of [["a1009", "name"], ["a10010", "email"], ["a10012", "phone"]]) {
        const input = form?.querySelector<HTMLInputElement>(`input[name="${field}"]`);
        if (input && !input.id) input.id = `xhl_chat_form-${name}`;
      }
    };
    assignIds();
    const observer = new MutationObserver(assignIds);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return null;
}
