import { NextResponse } from "next/server";
import { addNote, deleteNote } from "@/lib/queries";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    trade_id?: string | null;
    date?: string;
    content?: string;
    tags?: string | null;
  };
  if (!body.content?.trim()) {
    return NextResponse.json({ ok: false, message: "La nota está vacía" }, { status: 400 });
  }
  addNote({
    trade_id: body.trade_id ?? null,
    date: body.date ?? new Date().toISOString().slice(0, 10),
    content: body.content.trim(),
    tags: body.tags ?? null,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const { id } = (await req.json()) as { id: number };
  if (typeof id !== "number") {
    return NextResponse.json({ ok: false, message: "Falta el id" }, { status: 400 });
  }
  deleteNote(id);
  return NextResponse.json({ ok: true });
}
