import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function listStaff() {
  const { data: users, error } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw new Error("Could not load accounts.");
  const { data: roles } = await supabaseAdmin.from("user_roles").select("user_id, role");
  return users.users
    .filter((u) => roles?.some((r) => r.user_id === u.id))
    .map((u) => ({
      id: u.id,
      email: u.email ?? "",
      createdAt: u.created_at,
      roles: (roles ?? []).filter((r) => r.user_id === u.id).map((r) => r.role as string),
    }));
}
