import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { DefaultCellComponentProps } from "payload";
import { PostViewCell } from "./PostViewCell";

const render = (rowData: DefaultCellComponentProps["rowData"]) =>
  renderToStaticMarkup(createElement(PostViewCell, { rowData } as DefaultCellComponentProps));

test("published articles open their encoded frontend URL in a new tab", () => {
  const html = render({ status: "published", slug: "juice / 果汁" });
  assert.ok(html.includes('href="/posts/juice%20%2F%20%E6%9E%9C%E6%B1%81"'));
  assert.ok(html.includes('target="_blank"'));
  assert.ok(html.includes('rel="noopener noreferrer"'));
});

test("draft, archived and missing-slug articles do not link to unavailable pages", () => {
  for (const row of [
    { status: "draft", slug: "juice" },
    { status: "archived", slug: "juice" },
    { status: "published" },
  ]) assert.equal(render(row), "—");
});
