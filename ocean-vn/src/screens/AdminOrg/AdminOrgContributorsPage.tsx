"use client";

import React from "react";
import { MOCK_ORG_CONTRIBUTORS } from "@/src/screens/Admin/adminData";
import OrgPeopleManager from "./components/OrgPeopleManager";

export default function AdminOrgContributorsPage() {
  return (
    <OrgPeopleManager
      title="Cá nhân đóng góp"
      description="Ghi nhận các chuyên gia, nhiếp ảnh gia và cộng tác viên đóng góp dữ liệu sinh vật biển."
      itemLabel="cá nhân đóng góp"
      initialItems={MOCK_ORG_CONTRIBUTORS}
    />
  );
}
