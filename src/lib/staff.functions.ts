import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ADMIN_ROLES } from "./admin-permissions";

const approvedRoles = ADMIN_ROLES.map((r) => r.role);

export const getStaff = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("can_manage", {
      _user_id: context.userId,
      _module: "staff",
    });
    if (error || !data) throw new Error("Super Admin authorization required.");
    const { listStaff } = await import("./staff.server");
    return listStaff();
  });

export const updateStaffRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        userId: z.string().uuid(),
        role: z.string().refine((r) => approvedRoles.some((v) => v === r) || r === "editor"),
        grant: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const r = await context.supabase.rpc("change_admin_role", {
      _user_id: data.userId,
      _role: data.role,
      _grant: data.grant,
    });
    if (r.error) throw new Error(r.error.message);
    return { ok: true };
  });
