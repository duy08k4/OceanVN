"use client";

import React from "react";
import { MOCK_ORG_MEMBERS } from "@/src/screens/Admin/adminData";
import OrgPeopleManager from "./components/OrgPeopleManager";

export default function AdminOrgMembersPage() {
  return (
    <OrgPeopleManager
      title="Thành viên nhóm"
      description="Quản lý danh sách thành viên hiển thị trên trang Về chúng tôi."
      itemLabel="thành viên"
      initialItems={MOCK_ORG_MEMBERS}
    />
  );
}
