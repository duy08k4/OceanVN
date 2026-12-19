import { redirect } from "next/navigation";

export default function AppAdminPermissionsPage() {
  redirect("/admin/permissions/groups");
}
