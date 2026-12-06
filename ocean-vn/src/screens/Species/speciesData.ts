import type { Species } from "@/src/types";

const NOW_ISO = "2026-12-06T09:00:00+07:00";

/**
 * 6 loài mẫu theo đúng schema `species` + các bảng quan hệ.
 * Bên dưới dùng vòng lặp nhân bản nhẹ để kiểm thử phân trang 60 loài/trang và gom cụm bản đồ;
 * sau này chỉ cần bỏ vòng lặp hoặc thay bằng dữ liệu thật.
 */
export const BASE_MOCK_SPECIES: Species[] = [
  {
    id: "sp-hippocampus-kuda",
    group: "Cá xương",
    phylum: "Chordata",
    class: "Actinopterygii",
    order: "Syngnathiformes",
    famila: "Syngnathidae",
    genus: "Hippocampus",
    species: "kuda",
    threatened_symbol: "VU",
    impact: "Suy giảm sinh cảnh thảm cỏ biển và khai thác quá mức.",
    description:
      "Cá ngựa đen sinh sống chủ yếu tại thảm cỏ biển, rừng ngập mặn và rạn nông ven bờ.",
    characteristic:
      "Thân không vảy, bọc vòng xương; mõm dạng ống; con đực mang túi ấp trứng.",
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
    common_names: [
      {
        id: "cn-1",
        species_id: "sp-hippocampus-kuda",
        name: "Cá ngựa đen",
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
    coordinates: [
      {
        id: "coord-1a",
        species_id: "sp-hippocampus-kuda",
        latitude: 12.2388,
        longitude: 109.1967,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
      {
        id: "coord-1b",
        species_id: "sp-hippocampus-kuda",
        latitude: 10.2286,
        longitude: 103.9571,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
    references: [
      {
        id: "ref-1a",
        species_id: "sp-hippocampus-kuda",
        path: "https://www.marinespecies.org/aphia.php?p=taxdetails&id=159451",
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
      {
        id: "ref-1b",
        species_id: "sp-hippocampus-kuda",
        path: "https://www.iucnredlist.org/species/10075/16664386",
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
    thumbnails: [
      {
        id: "thumb-1",
        species_id: "sp-hippocampus-kuda",
        description: "Thảm cỏ biển — sinh cảnh đặc trưng của cá ngựa đen",
        thumbnail: "/images/standin/photo-f102000352-960.jpg",
        is_primary: true,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
      {
        id: "thumb-1b",
        species_id: "sp-hippocampus-kuda",
        description: "Thảm thực vật biển ven bờ nơi cá thể con trú ẩn",
        thumbnail: "/images/standin/photo-f107310307-500.jpg",
        is_primary: false,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
  },
  {
    id: "sp-eretmochelys-imbricata",
    group: "Bò sát biển",
    phylum: "Chordata",
    class: "Reptilia",
    order: "Testudines",
    famila: "Cheloniidae",
    genus: "Eretmochelys",
    species: "imbricata",
    threatened_symbol: "CR",
    impact: "Khai thác mai rùa, mất bãi đẻ và mắc lưới đánh cá.",
    description:
      "Đồi mồi thường kiếm ăn quanh các rạn san hô vùng biển nhiệt đới Việt Nam.",
    characteristic:
      "Mỏ quặp giống mỏ chim ưng, tấm vảy mai xếp chồng lên nhau với vân hổ phách.",
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
    common_names: [
      {
        id: "cn-2",
        species_id: "sp-eretmochelys-imbricata",
        name: "Đồi mồi",
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
    coordinates: [
      {
        id: "coord-2a",
        species_id: "sp-eretmochelys-imbricata",
        latitude: 8.6869,
        longitude: 106.6064,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
      {
        id: "coord-2b",
        species_id: "sp-eretmochelys-imbricata",
        latitude: 10.715,
        longitude: 114.37,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
    references: [
      {
        id: "ref-2a",
        species_id: "sp-eretmochelys-imbricata",
        path: "https://www.marinespecies.org/aphia.php?p=taxdetails&id=137205",
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
      {
        id: "ref-2b",
        species_id: "sp-eretmochelys-imbricata",
        path: "Sách Đỏ Việt Nam — Phần Động vật, NXB Khoa học Tự nhiên & Công nghệ",
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
    thumbnails: [
      {
        id: "thumb-2",
        species_id: "sp-eretmochelys-imbricata",
        description: "Cá thể đồi mồi bơi gần rạn san hô",
        thumbnail: "/images/standin/photo-f61113931-960.jpg",
        is_primary: true,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
      {
        id: "thumb-2b",
        species_id: "sp-eretmochelys-imbricata",
        description: "Sinh cảnh rạn san hô nơi đồi mồi thường tìm kiếm bọt biển",
        thumbnail: "/images/standin/photo-f24932180-1280.jpg",
        is_primary: false,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
  },
  {
    id: "sp-chelonia-mydas",
    group: "Bò sát biển",
    phylum: "Chordata",
    class: "Reptilia",
    order: "Testudines",
    famila: "Cheloniidae",
    genus: "Chelonia",
    species: "mydas",
    threatened_symbol: "EN",
    impact: "Ô nhiễm ánh sáng tại bãi đẻ, rác thải nhựa và suy thoái cỏ biển.",
    description:
      "Vích (rùa xanh) là loài rùa biển có kích thước lớn, trưởng thành ăn cỏ biển và tảo.",
    characteristic:
      "Có một đôi vảy trán trước mắt, mai trơn màu xanh ô-liu đến nâu sẫm.",
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
    common_names: [
      {
        id: "cn-3",
        species_id: "sp-chelonia-mydas",
        name: "Vích (Rùa xanh)",
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
    coordinates: [
      {
        id: "coord-3a",
        species_id: "sp-chelonia-mydas",
        latitude: 16.53,
        longitude: 111.61,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
      {
        id: "coord-3b",
        species_id: "sp-chelonia-mydas",
        latitude: 8.71,
        longitude: 106.64,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
    references: [],
    thumbnails: [
      {
        id: "thumb-3",
        species_id: "sp-chelonia-mydas",
        description: "Rùa xanh di chuyển trên tầng nước nông",
        thumbnail: "/images/standin/photo-f82104664-960.jpg",
        is_primary: true,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
  },
  {
    id: "sp-amphiprion-ocellaris",
    group: "Cá xương",
    phylum: "Chordata",
    class: "Actinopterygii",
    order: "Ovalentaria incertae sedis",
    famila: "Pomacentridae",
    genus: "Amphiprion",
    species: "ocellaris",
    threatened_symbol: "LC",
    impact: "Khai thác cá cảnh rạn và tẩy trắng hải quỳ chủ.",
    description:
      "Cá khoang cổ cam sống cộng sinh chặt chẽ cùng hải quỳ tại các rạn san hô.",
    characteristic:
      "Thân cam tươi với 3 dải trắng viền đen mảnh đặc trưng.",
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
    common_names: [
      {
        id: "cn-4",
        species_id: "sp-amphiprion-ocellaris",
        name: "Cá khoang cổ cam",
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
    coordinates: [
      {
        id: "coord-4a",
        species_id: "sp-amphiprion-ocellaris",
        latitude: 15.955,
        longitude: 108.508,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
      {
        id: "coord-4b",
        species_id: "sp-amphiprion-ocellaris",
        latitude: 12.172,
        longitude: 109.306,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
    references: [],
    thumbnails: [
      {
        id: "thumb-4",
        species_id: "sp-amphiprion-ocellaris",
        description: "Cá khoang cổ sống cộng sinh cùng hải quỳ",
        thumbnail: "/images/standin/photo-f101628082-960.jpg",
        is_primary: true,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
  },
  {
    id: "sp-acropora-millepora",
    group: "San hô",
    phylum: "Cnidaria",
    class: "Anthozoa",
    order: "Scleractinia",
    famila: "Acroporidae",
    genus: "Acropora",
    species: "millepora",
    threatened_symbol: "NT",
    impact: "Nhạy cảm với dị thường nhiệt độ nước biển gây tẩy trắng san hô.",
    description:
      "Loài san hô cứng tạo rạn phổ biến tại các rạn nông đón sáng vùng biển nhiệt đới.",
    characteristic:
      "Tập đoàn dạng mâm hoặc cành ngắn dày, chén san hô đồng đều giống vảy.",
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
    common_names: [
      {
        id: "cn-5",
        species_id: "sp-acropora-millepora",
        name: "San hô cành vảy",
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
    coordinates: [
      {
        id: "coord-5a",
        species_id: "sp-acropora-millepora",
        latitude: 16.45,
        longitude: 112.12,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
      {
        id: "coord-5b",
        species_id: "sp-acropora-millepora",
        latitude: 9.85,
        longitude: 113.85,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
    references: [],
    thumbnails: [
      {
        id: "thumb-5",
        species_id: "sp-acropora-millepora",
        description: "Quần xã san hô cứng phát triển trên rạn nông",
        thumbnail: "/images/standin/photo-f24932180-1280.jpg",
        is_primary: true,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
  },
  {
    id: "sp-chromodoris-annae",
    group: "Thân mềm",
    phylum: "Mollusca",
    class: "Gastropoda",
    order: "Nudibranchia",
    famila: "Chromodorididae",
    genus: "Chromodoris",
    species: "annae",
    threatened_symbol: "NE",
    impact: "Phụ thuộc vào nguồn bọt biển làm thức ăn trên nền rạn.",
    description:
      "Sên biển trần có màu sắc rực rỡ, thường di chuyển trên nền san hô chết và bọt biển.",
    characteristic:
      "Thân xanh lam điểm chấm đen nhỏ, viền áo choàng trắng vàng nổi bật.",
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
    common_names: [
      {
        id: "cn-6",
        species_id: "sp-chromodoris-annae",
        name: "Sên biển lam viền vàng",
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
    coordinates: [
      {
        id: "coord-6a",
        species_id: "sp-chromodoris-annae",
        latitude: 12.66,
        longitude: 109.38,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
      {
        id: "coord-6b",
        species_id: "sp-chromodoris-annae",
        latitude: 20.82,
        longitude: 107.12,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
    references: [],
    thumbnails: [
      {
        id: "thumb-6",
        species_id: "sp-chromodoris-annae",
        description: "Sên biển và dải trứng trên nền đáy rạn",
        thumbnail: "/images/standin/photo-f157816055-960.jpg",
        is_primary: true,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      },
    ],
  },
];

/**
 * Nhân bản tạm từ 6 loài mẫu thành 144 dòng (2 trang với 120 loài/trang) để kiểm thử phân trang và bản đồ.
 */
export const MOCK_SPECIES: Species[] = Array.from(
  { length: 24 },
  (_, batchIndex) =>
    BASE_MOCK_SPECIES.map((base, itemIndex) => {
      if (batchIndex === 0) {
        return base;
      }

      const id = `${base.id}-sample-${batchIndex + 1}`;
      const latShift = ((batchIndex % 4) - 1.5) * 0.14;
      const lngShift = ((itemIndex % 3) - 1) * 0.16;

      return {
        ...base,
        id,
        common_names: base.common_names.map((cn) => ({
          ...cn,
          id: `${cn.id}-${batchIndex + 1}`,
          species_id: id,
        })),
        coordinates: base.coordinates.map((coord) => ({
          ...coord,
          id: `${coord.id}-${batchIndex + 1}`,
          species_id: id,
          latitude: Number((coord.latitude + latShift).toFixed(4)),
          longitude: Number((coord.longitude + lngShift).toFixed(4)),
        })),
        thumbnails: base.thumbnails.map((thumb) => ({
          ...thumb,
          id: `${thumb.id}-${batchIndex + 1}`,
          species_id: id,
        })),
        references: base.references.map((ref) => ({
          ...ref,
          id: `${ref.id}-${batchIndex + 1}`,
          species_id: id,
        })),
      };
    })
).flat();
