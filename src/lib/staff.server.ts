import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function assertAdmin(userId: string) {
  const { data } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (!data) throw new Error("Only administrators can manage staff access.");
}

export async function listStaff() {
  const { data: users, error } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw new Error("Could not load accounts.");
  const { data: roles } = await supabaseAdmin.from("user_roles").select("user_id, role");
  return users.users.map((u) => ({
    id: u.id,
    email: u.email ?? "",
    createdAt: u.created_at,
    roles: (roles ?? []).filter((r) => r.user_id === u.id).map((r) => r.role as string),
  }));
}

export async function setStaffRole(actorId: string, userId: string, role: "admin" | "editor", grant: boolean) {
  if (!grant && role === "admin") {
    if (userId === actorId) throw new Error("You can't remove your own administrator access.");
    const { count } = await supabaseAdmin.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "admin");
    if ((count ?? 0) <= 1) throw new Error("There must always be at least one administrator.");
  }
  const { error } = grant
    ? await supabaseAdmin.from("user_roles").upsert({ user_id: userId, role }, { onConflict: "user_id,role", ignoreDuplicates: true })
    : await supabaseAdmin.from("user_roles").delete().eq("user_id", userId).eq("role", role);
  if (error) throw new Error("Could not update access.");
}
