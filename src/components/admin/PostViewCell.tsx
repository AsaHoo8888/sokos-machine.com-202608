"use client";

import React from "react";
import type { DefaultCellComponentProps } from "payload";

export function PostViewCell({ rowData }: DefaultCellComponentProps) {
  if (rowData.status !== "published" || !rowData.slug) return <>—</>;

  return (
    <a href={`/posts/${encodeURIComponent(rowData.slug)}`} target="_blank" rel="noopener noreferrer">
      View ↗
    </a>
  );
}
