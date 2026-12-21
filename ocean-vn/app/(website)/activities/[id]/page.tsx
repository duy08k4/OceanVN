import { cache } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ApiError } from "@/src/lib/apiClient";
import ActivityDetailPage from "@/src/screens/Activities/ActivityDetailPage";
import { fetchPublicPostDetail } from "@/src/screens/Activities/service";

export const dynamic = "force-dynamic";

interface ActivityDetailRouteProps {
  params: Promise<{ id: string }>;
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

  return {
    title: `${detail.post.title} | SVBVN`,
    description:
      detail.post.description ??
      "Chi tiết hoạt động, tin tức và dự án bảo tồn sinh vật biển Việt Nam.",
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

  return (
    <ActivityDetailPage
      post={detail.post}
      relatedPosts={detail.related_posts}
    />
  );
}
