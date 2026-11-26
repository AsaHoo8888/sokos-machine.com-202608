"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { captureSource } from "@/lib/inquiry-tracking";

export function VisitSource() {
  const pathname = usePathname();
  const search = useSearchParams();
  useEffect(() => { captureSource(); }, [pathname, search]);
  return null;
}
