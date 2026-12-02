import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin, listStaff, setStaffRole } from "./staff.server";

export const getStaff = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => { await assertAdmin(context.userId); return listStaff(); });

export const updateStaffRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid(), role: z.enum(["admin", "editor"]), grant: z.boolean() }).parse(d))
  .handler(async ({ context, data }) => { await assertAdmin(context.userId); await setStaffRole(context.userId, data.userId, data.role, data.grant); return { ok: true }; });
