import { NextResponse } from "next/server";
import { addNote, deleteNote } from "@/lib/queries";
import { localDay } from "@/lib/format";

export async function POST(req: Request) {
  let body: { trade_id?: string | null; date?: string; content?: string; tags?: string | null };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Cuerpo inválido" }, { status: 400 });
  }
  if (!body.content?.trim()) {
    return NextResponse.json({ ok: false, message: "La nota está vacía" }, { status: 400 });
  }
  await addNote({
    trade_id: body.trade_id ?? null,
    date: body.date ?? localDay(),
    content: body.content.trim(),
    tags: body.tags ?? null,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  let body: { id?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Cuerpo inválido" }, { status: 400 });
  }
  if (typeof body.id !== "number") {
    return NextResponse.json({ ok: false, message: "Falta el id" }, { status: 400 });
  }
  await deleteNote(body.id);
  return NextResponse.json({ ok: true });
}
