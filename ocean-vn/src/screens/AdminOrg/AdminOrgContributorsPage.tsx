"use client";

import React from "react";
import OrgPeopleManager from "./components/OrgPeopleManager";

export default function AdminOrgContributorsPage() {
  return (
    <OrgPeopleManager
      kind="contributors"
      title="Cá nhân đóng góp"
      description="Ghi nhận các chuyên gia, nhiếp ảnh gia và cộng tác viên đóng góp dữ liệu sinh vật biển."
      itemLabel="cá nhân đóng góp"
    />
  );
}
