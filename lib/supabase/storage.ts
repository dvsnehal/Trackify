import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

// Remove every stored PDF under a path prefix ("{org}" or "{org}/{profile}"). Runs as the user, so
// storage RLS decides what may be removed. Files go BEFORE rows: if this stops half-way the rows
// still point at what is left and the delete can simply be run again; the other order would
// leave health files behind with nothing pointing at them.
export async function removeFolder(supabase: SupabaseClient<Database>, prefix: string): Promise<void> {
  const bucket = supabase.storage.from("reports");
  for (;;) {
    const { data, error } = await bucket.list(prefix, { limit: 100 });
    if (error) throw new Error("storage_list_failed");
    if (!data?.length) return;
    const files = data.filter((o) => o.id !== null).map((o) => `${prefix}/${o.name}`);
    for (const folder of data.filter((o) => o.id === null)) await removeFolder(supabase, `${prefix}/${folder.name}`);
    if (files.length) {
      const { error: removeError } = await bucket.remove(files);
      if (removeError) throw new Error("storage_remove_failed");
    } else if (data.every((o) => o.id === null)) return; // only (now empty) folders left
  }
}
