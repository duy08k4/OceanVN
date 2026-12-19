"use client";

import React from "react";
import OrgPeopleManager from "./components/OrgPeopleManager";

export default function AdminOrgMembersPage() {
  return (
    <OrgPeopleManager
      kind="members"
      title="Thành viên nhóm"
      description="Quản lý danh sách thành viên hiển thị trên trang Về chúng tôi."
      itemLabel="thành viên"
    />
  );
}
