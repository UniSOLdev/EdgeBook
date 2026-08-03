import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX = 5 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File required" }, { status: 400 });
    }
    if (!ALLOWED.has(file.type) || file.size > MAX) {
      return NextResponse.json({ error: "Invalid file type or size (max 5MB)." }, { status: 400 });
    }

    const tradePlanId = String(form.get("tradePlanId") ?? "") || null;
    const journalEntryId = String(form.get("journalEntryId") ?? "") || null;
    let confirmedValues: Record<string, unknown> = {};
    try {
      confirmedValues = JSON.parse(String(form.get("confirmedValues") ?? "{}"));
    } catch {
      confirmedValues = {};
    }

    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${user.id}/${tradePlanId || journalEntryId || "general"}/${crypto.randomUUID()}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from("trade-screenshots")
      .upload(path, buffer, { contentType: file.type, upsert: false });

    if (uploadError) {
      logger.error("screenshot upload failed", { message: uploadError.message });
      return NextResponse.json({ error: "Unable to upload screenshot." }, { status: 500 });
    }

    const { data: row, error } = await supabase
      .from("trade_screenshots")
      .insert({
        user_id: user.id,
        trade_plan_id: tradePlanId,
        journal_entry_id: journalEntryId,
        storage_path: path,
        mime_type: file.type,
        byte_size: file.size,
        confirmed_values: confirmedValues,
      })
      .select("id, storage_path")
      .single();

    if (error || !row) {
      return NextResponse.json({ error: "Unable to save screenshot metadata." }, { status: 500 });
    }

    const { data: signed } = await supabase.storage
      .from("trade-screenshots")
      .createSignedUrl(path, 600);

    return NextResponse.json({
      id: row.id,
      signedUrl: signed?.signedUrl ?? null,
      note: "Confirm values manually; OCR is not trusted as source of truth in V1.",
    });
  } catch (e) {
    logger.error("screenshot route error", {
      message: e instanceof Error ? e.message : "unknown",
    });
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}
