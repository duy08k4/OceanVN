import type { Metadata } from "next";
import SpeciesPage from "@/src/screens/Species/SpeciesPage";

export const metadata: Metadata = {
  title: "Dữ liệu sinh vật biển | OceanVN",
  description:
    "Tra cứu danh mục các loài sinh vật biển Việt Nam theo tên khoa học, mức độ đe dọa IUCN và bản đồ phân bố tổng quan.",
};

interface SpeciesPageAppProps {
  searchParams?: Promise<{ q?: string }>;
}

export default async function SpeciesPageApp({
  searchParams,
}: SpeciesPageAppProps) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const initialQuery = resolvedParams?.q?.trim() ?? "";

  return <SpeciesPage initialQuery={initialQuery} />;
}
