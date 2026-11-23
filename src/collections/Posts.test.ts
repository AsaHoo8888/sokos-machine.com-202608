import assert from "node:assert/strict";
import test from "node:test";
import type { PayloadRequest } from "payload";

import { generatePostSlug, Posts } from "./Posts.ts";
import { Media } from "./Media.ts";

test("only published posts are public and only authenticated users can write", async () => {
  const anonymous = { req: { user: null } as PayloadRequest };
  const authenticated = { req: { user: { id: 1, collection: "users" } } as PayloadRequest };

  assert.deepEqual(await Posts.access!.read!(anonymous), { status: { equals: "published" } });
  assert.equal(await Posts.access!.read!(authenticated), true);
  for (const operation of ["create", "update", "delete"] as const) {
    assert.equal(await Posts.access![operation]!(anonymous), false);
    assert.equal(await Posts.access![operation]!(authenticated), true);
  }
});

test("media are public but uploads and changes require authentication", async () => {
  const anonymous = { req: { user: null } as PayloadRequest };
  const authenticated = { req: { user: { id: 1, collection: "users" } } as PayloadRequest };

  assert.equal(await Media.access!.read!(anonymous), true);
  for (const operation of ["create", "update", "delete"] as const) {
    assert.equal(await Media.access![operation]!(anonymous), false);
    assert.equal(await Media.access![operation]!(authenticated), true);
  }
  assert.ok(typeof Media.upload === "object");
  for (const mimeType of ["image/png", "video/mp4", "video/webm"]) {
    assert.ok(Media.upload.mimeTypes?.includes(mimeType));
  }
  const cover = Posts.fields.find((field) => "name" in field && field.name === "coverImage");
  assert.ok(cover?.type === "upload");
  assert.deepEqual(cover.filterOptions, { mimeType: { contains: "image/" } });
  assert.equal(Posts.fields.find((field) => "name" in field && field.name === "content")?.type, "richText");
});

test("empty post slugs are generated on save without replacing manual or existing URLs", async () => {
  const run = (args: Partial<Parameters<typeof generatePostSlug>[0]>) =>
    generatePostSlug(args as Parameters<typeof generatePostSlug>[0]);
  assert.equal(await run({ value: "", siblingData: { title: "Juice Filling Line!" } }), "juice-filling-line");
  assert.equal(await run({ value: "custom-url", siblingData: { title: "New title" } }), "custom-url");
  assert.equal(await run({ value: undefined, originalDoc: { slug: "existing-url" }, siblingData: { title: "New title" } }), "existing-url");
  assert.equal(await run({ value: "", siblingData: { title: "!!!" } }), "");
});

test("the editor accepts an empty slug only when the title can generate one", async () => {
  const field = Posts.fields.find((field) => "name" in field && field.name === "slug");
  assert.ok(field?.type === "text" && typeof field.validate === "function");
  const validate = field.validate as unknown as (value: string, args: { data: { title: string } }) => true | string;
  assert.equal(validate("", { data: { title: "Juice Filling Line" } }), true);
  assert.equal(typeof validate("", { data: { title: "!!!" } }), "string");
  assert.equal(validate("custom-url", { data: { title: "中文标题" } }), true);
});
