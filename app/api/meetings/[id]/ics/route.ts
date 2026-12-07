// "Add to calendar" without any calendar API: a standard .ics file every calendar app opens.
import { emailGuess, getMeeting, person } from "@/lib/db";
import { scoped } from "@/app/scoped";

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/\r\n?/g, "\n").replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n"); // no raw CR/LF: notes can't inject lines

export const GET = scoped(async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
  const m = getMeeting(Number((await params).id));
  const p = m && person(m.founder_id);
  if (!m || !p) return new Response("Meeting not found", { status: 404 });
  const start = new Date(m.starts_at), end = new Date(start.getTime() + 30 * 60_000);
  const email = emailGuess(p.id)?.email;
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Chitthi//EN", "BEGIN:VEVENT",
    `UID:chitthi-meeting-${m.id}`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(`Coffee chat with ${p.name} (${p.company.name})`)}`,
    `DESCRIPTION:${esc([m.notes, email && `Founder email: ${email}`].filter(Boolean).join("\n"))}`,
    `STATUS:${m.status === "cancelled" ? "CANCELLED" : "CONFIRMED"}`, "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  return new Response(ics, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="chitthi-meeting-${m.id}.ics"` },
  });
});
