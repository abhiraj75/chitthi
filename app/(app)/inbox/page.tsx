// The test inbox, inside the app: reads the local Mailpit catcher over its API (it's never exposed
// publicly). In the demo it shows only mail sent to this workspace's own address.
import Link from "next/link";
import { getProfile, EMPTY } from "@/lib/db";
import { testRecipient } from "@/lib/email";
import { DEMO } from "@/lib/workspace";
import { ist, one, PageHead, type SP } from "@/app/_components/ui";
import { scoped } from "@/app/scoped";

export const metadata = { title: "Test inbox" };

type Addr = { Name: string; Address: string };
type Summary = { ID: string; From: Addr; To: Addr[]; Subject: string; Created: string; Snippet: string };
type Full = Summary & { Date: string; Text: string };

const api = async <T,>(path: string): Promise<T | null> => {
  const r = await fetch(`${process.env.MAILPIT_URL}/api/v1/${path}`, { cache: "no-store", signal: AbortSignal.timeout(5000) }).catch(() => null);
  return r?.ok ? ((await r.json()) as T) : null;
};

async function Inbox({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  if (!process.env.MAILPIT_URL) {
    return <><PageHead title="Test inbox" lede="This build sends test emails to a preview link or your own inbox instead. Look for “Open test copy” on each sent email." /></>;
  }
  const to = testRecipient(getProfile() ?? EMPTY);
  const mine = (m: Summary) => !DEMO || m.To.some((t) => t.Address === to);
  const list = (await api<{ messages: Summary[] }>(`search?limit=50&query=${encodeURIComponent(`to:"${to}"`)}`))?.messages.filter(mine) ?? [];
  const id = one(sp.m) || list[0]?.ID;
  const open = id ? await api<Full>(`message/${encodeURIComponent(id)}`) : null;
  const shown = open && mine(open) ? open : null; // never open someone else's mail by guessing an id

  return (
    <>
      <PageHead title="Test inbox" lede={<>Every test send lands here, at <b>{to}</b>. Delivered over SMTP to a mail catcher on this server, so nothing reaches a founder.</>} />
      {!list.length ? (
        <p className="panel px-4 py-6 text-sm text-ink-soft">Nothing yet. Approve a draft and press <b>Send now</b> on the Messages page, and it arrives here within seconds.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <ul className="panel divide-y-2 divide-rule overflow-hidden" aria-label="Messages">
            {list.map((m) => (
              <li key={m.ID}>
                <Link href={`/inbox?m=${m.ID}`} aria-current={m.ID === shown?.ID ? "true" : undefined}
                  className={`block px-4 py-3 hover:bg-marigold-soft/50 ${m.ID === shown?.ID ? "bg-marigold-soft" : ""}`}>
                  <span className="block truncate text-sm font-bold">{m.Subject}</span>
                  <span className="block text-xs text-muted">{ist(m.Created)}</span>
                  <span className="mt-1 line-clamp-2 block text-xs text-ink-soft">{m.Snippet}</span>
                </Link>
              </li>
            ))}
          </ul>
          {shown && (
            <article className="letter ruled p-6">
              <h2 className="display text-2xl">{shown.Subject}</h2>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 text-sm">
                <dt className="font-bold">From</dt><dd>{shown.From.Address}</dd>
                <dt className="font-bold">To</dt><dd>{shown.To.map((t) => t.Address).join(", ")}</dd>
                <dt className="font-bold">Date</dt><dd>{ist(shown.Date)}</dd>
              </dl>
              <p className="mt-5 text-[15px] leading-7 whitespace-pre-wrap">{shown.Text}</p>
            </article>
          )}
        </div>
      )}
    </>
  );
}

export default scoped(Inbox);
