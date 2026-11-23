import type { Access, CollectionConfig, FieldHook } from "payload";
import { BlocksFeature, FixedToolbarFeature, lexicalEditor } from "@payloadcms/richtext-lexical";

import { slugify } from "payload/shared";

import { youtubeEmbedUrl } from "../lib/youtube.ts";

const authenticated: Access = ({ req: { user } }) => Boolean(user);

export const generatePostSlug: FieldHook = ({ value, originalDoc, siblingData }) =>
  value || originalDoc?.slug || slugify(siblingData.title);

export const Posts: CollectionConfig = {
  slug: "posts",
  admin: {
    defaultColumns: ["title", "slug", "status", "view", "updatedAt"],
    useAsTitle: "title",
  },
  access: {
    create: authenticated,
    delete: authenticated,
    read: ({ req: { user } }) => user ? true : { status: { equals: "published" } },
    update: authenticated,
  },
  fields: [
    { name: "title", type: "text", required: true },
    {
      name: "slug",
      type: "text",
      required: true,
      unique: true,
      hooks: { beforeValidate: [generatePostSlug] },
      validate: (value: unknown, { data }: { data?: unknown }) => Boolean(value || slugify((data as { title?: string } | undefined)?.title)) || "请填写 Slug，或提供可生成 Slug 的英文标题",
      admin: { description: "留空时保存会根据英文标题自动生成；已有链接不会随标题变化。" },
    },
    {
      name: "view",
      type: "ui",
      label: "View",
      admin: {
        disableListColumn: false,
        condition: () => false,
        components: { Cell: "/src/components/admin/PostViewCell#PostViewCell" },
      },
    },
    { name: "excerpt", type: "textarea" },
    { name: "coverImage", type: "upload", relationTo: "media", filterOptions: { mimeType: { contains: "image/" } } },
    {
      name: "content",
      type: "richText",
      required: true,
      editor: lexicalEditor({
        features: ({ defaultFeatures }) => [
          ...defaultFeatures,
          FixedToolbarFeature(),
          BlocksFeature({
            blocks: [{
              slug: "youtube",
              labels: { singular: "YouTube 视频", plural: "YouTube 视频" },
              fields: [{
                name: "url",
                label: "YouTube 链接",
                type: "text",
                required: true,
                validate: (value: unknown) => Boolean(youtubeEmbedUrl(value)) || "请输入有效的 YouTube 视频链接",
              }],
            }],
          }),
        ],
      }),
    },
    {
      name: "status",
      type: "select",
      defaultValue: "draft",
      options: ["draft", "published", "archived"],
      required: true,
    },
    { name: "seoTitle", type: "text" },
    { name: "seoDescription", type: "textarea" },
  ],
};
