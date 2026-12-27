import { cache } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ApiError } from "@/src/lib/apiClient";
import { toAbsoluteImageUrl, toAbsoluteUrl } from "@/src/lib/siteUrl";
import ActivityDetailPage from "@/src/screens/Activities/ActivityDetailPage";
import { fetchPublicPostDetail } from "@/src/screens/Activities/service";
import type { Post } from "@/src/types";

export const dynamic = "force-dynamic";

interface ActivityDetailRouteProps {
  params: Promise<{ id: string }>;
}

function getPrimaryPostImage(post: Post): string | undefined {
  const asset =
    post.assets.find((item) => item.is_primary) ?? post.assets[0] ?? null;
  return toAbsoluteImageUrl(asset?.url);
}

const getCachedPostDetail = cache(async (id: string) => {
  try {
    return await fetchPublicPostDetail(id, {
      next: { revalidate: 300, tags: ["posts", `posts:${id}`] },
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return null;
    }
    throw err;
  }
});

export async function generateMetadata({
  params,
}: ActivityDetailRouteProps): Promise<Metadata> {
  const { id } = await params;
  const detail = await getCachedPostDetail(id).catch(() => null);

  if (!detail) {
    return {
      title: "Không tìm thấy bài viết | SVBVN",
      robots: { index: false, follow: false },
    };
  }

  const { post } = detail;
  const description =
    post.description ??
    "Chi tiết hoạt động, tin tức và dự án bảo tồn sinh vật biển Việt Nam.";
  const canonicalUrl = toAbsoluteUrl(`/activities/${post.id}`);
  const coverImage = getPrimaryPostImage(post);
  const publishedTime = post.published_at ?? post.created_at;

  return {
    title: `${post.title} | SVBVN`,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${post.title} | SVBVN`,
      description,
      url: canonicalUrl,
      type: "article",
      publishedTime,
      modifiedTime: post.updated_at,
      images: coverImage ? [{ url: coverImage }] : undefined,
    },
    twitter: {
      card: coverImage ? "summary_large_image" : "summary",
      title: `${post.title} | SVBVN`,
      description,
      images: coverImage ? [coverImage] : undefined,
    },
  };
}

export default async function AppActivityDetailPage({
  params,
}: ActivityDetailRouteProps) {
  const { id } = await params;
  const detail = await getCachedPostDetail(id);

  if (!detail) {
    notFound();
  }

  if (detail.post.is_external) {
    if (detail.post.source_url) {
      redirect(detail.post.source_url);
    }
    notFound();
  }

  const { post } = detail;
  const canonicalUrl = toAbsoluteUrl(`/activities/${post.id}`);
  const coverImage = getPrimaryPostImage(post);
  const logoUrl = toAbsoluteImageUrl("/OceanVN.png");

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: post.title,
      description:
        post.description ??
        "Chi tiết hoạt động, tin tức và dự án bảo tồn sinh vật biển Việt Nam.",
      mainEntityOfPage: canonicalUrl,
      datePublished: post.published_at ?? post.created_at,
      dateModified: post.updated_at,
      ...(coverImage ? { image: [coverImage] } : {}),
      author: {
        "@type": "Organization",
        name: post.source_author?.trim() || "Sinh vật biển Việt Nam (SVBVN)",
      },
      publisher: {
        "@type": "Organization",
        name: "Sinh vật biển Việt Nam (SVBVN)",
        ...(logoUrl
          ? { logo: { "@type": "ImageObject", url: logoUrl } }
          : {}),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Trang chủ",
          item: toAbsoluteUrl("/"),
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Hoạt động & Tin tức",
          item: toAbsoluteUrl("/activities"),
        },
        {
          "@type": "ListItem",
          position: 3,
          name: post.title,
          item: canonicalUrl,
        },
      ],
    },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <ActivityDetailPage
        post={post}
        relatedPosts={detail.related_posts}
      />
    </>
  );
}
