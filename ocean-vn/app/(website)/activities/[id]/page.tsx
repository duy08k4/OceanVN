import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { MOCK_POSTS } from "@/src/screens/Activities/activitiesData";
import ActivityDetailPage from "@/src/screens/Activities/ActivityDetailPage";
import { isPublicPost } from "@/src/screens/Activities/activityUtils";

interface ActivityDetailRouteProps {
  params: Promise<{ id: string }>;
}

function findPublicPost(id: string) {
  return MOCK_POSTS.find((post) => post.id === id && isPublicPost(post)) ?? null;
}

export async function generateStaticParams() {
  return MOCK_POSTS.filter(
    (post) => isPublicPost(post) && !post.is_external
  ).map((post) => ({ id: post.id }));
}

export async function generateMetadata({
  params,
}: ActivityDetailRouteProps): Promise<Metadata> {
  const { id } = await params;
  const post = findPublicPost(id);

  if (!post) {
    return {
      title: "Không tìm thấy bài viết | OceanVN",
    };
  }

  return {
    title: `${post.title} | OceanVN`,
    description:
      post.description ??
      "Chi tiết hoạt động, tin tức và dự án bảo tồn sinh vật biển Việt Nam.",
  };
}

export default async function AppActivityDetailPage({
  params,
}: ActivityDetailRouteProps) {
  const { id } = await params;
  const post = findPublicPost(id);

  if (!post) {
    notFound();
  }

  if (post.is_external) {
    if (post.source_url) {
      redirect(post.source_url);
    }
    notFound();
  }

  const relatedPosts = MOCK_POSTS.filter(
    (item) => isPublicPost(item) && item.id !== post.id
  )
    .sort((a, b) => {
      const aSameType = a.post_type === post.post_type ? 1 : 0;
      const bSameType = b.post_type === post.post_type ? 1 : 0;
      if (aSameType !== bSameType) return bSameType - aSameType;
      const timeA = a.published_at ? new Date(a.published_at).getTime() : 0;
      const timeB = b.published_at ? new Date(b.published_at).getTime() : 0;
      return timeB - timeA;
    })
    .slice(0, 3);

  return <ActivityDetailPage post={post} relatedPosts={relatedPosts} />;
}
