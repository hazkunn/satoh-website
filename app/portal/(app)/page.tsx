import Link from "next/link";
import { getSession } from "@/lib/portal/session";
import {
  DOW, eventStyle, events, memberById, members, posts, products, statusStyle, tagStyle, todayJST, yen, margin,
} from "@/lib/portal/data";
import { Avatar, Card, FileBadge, Icon } from "@/components/portal/ui";
import { readDoc } from "@/lib/bunsho/store";
import { NIPPOU } from "@/lib/bunsho/types";

export default async function PortalHome() {
  const session = await getSession();
  const me = memberById(session!.memberId);
  const today = todayJST();
  const dow = (today.getUTCDay() + 6) % 7;
  const todays = events.filter((e) => e.day === dow).sort((a, b) => a.start.localeCompare(b.start));
  const alerts = products.filter((p) => p.stock < p.reorder);
  const recentSales = products
    .flatMap((p) => p.sales.map((s) => ({ ...s, p })))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  const unread = (await readDoc().catch(() => null))?.reports.filter((r) => r.author !== me.id && !r.readBy.includes(me.id)) ?? [];
  const counts = members.reduce<Record<string, number>>((a, m) => ((a[m.status] = (a[m.status] || 0) + 1), a), {});

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* greeting */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-num text-sm tracking-[0.2em] text-muted">
            {today.getUTCFullYear()}.{String(today.getUTCMonth() + 1).padStart(2, "0")}.{String(today.getUTCDate()).padStart(2, "0")} ({DOW[dow]})
          </p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">おつかれさまです、{me.name.split(" ")[0]}さん</h1>
          <p className="mt-1 text-sm text-muted">
            今日の社内：在社 {counts["在社"] || 0}名 · 外出 {counts["外出"] || 0}名 · 出張 {counts["出張"] || 0}名 · 未読の報告書 {unread.length}件
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <QuickLink href="/portal/reports?new=1" icon="doc" label="日報を書く" primary />
          <QuickLink href="/portal/schedule" icon="calendar" label="予定を追加" />
          <QuickLink href="/portal/board" icon="megaphone" label="お知らせを投稿" />
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon="yen" label="今月の売上" value="¥12,480,000" delta="+8.2%" note="前年同月比" good />
        <Kpi icon="chart" label="粗利率" value="24.6%" delta="+1.1pt" note="前月比" good />
        <Kpi icon="truck" label="今月の受注件数" value="38件" delta="見積 61件" note="成約率 62%" />
        <Kpi icon="alert" label="在庫アラート" value={`${alerts.length}品目`} delta="発注点割れ" note="要発注" warn={alerts.length > 0} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* board */}
        <Card title="お知らせ" icon="megaphone" className="lg:col-span-2" action={<Link href="/portal/board" className="text-xs text-blue-600 hover:underline">すべて見る →</Link>}>
          <ul className="divide-y divide-line">
            {posts.slice(0, 4).map((p) => {
              const a = memberById(p.author);
              return (
                <li key={p.id} className="flex gap-4 px-5 py-4">
                  <Avatar member={a} size="h-10 w-10" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      {p.pinned && <Icon name="pin" className="h-3.5 w-3.5 text-kohaku" />}
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${tagStyle[p.tag]}`}>{p.tag}</span>
                      <span className="font-bold text-ink">{a.name}</span>
                      <span>{p.ago}</span>
                    </div>
                    <p className="mt-1 font-bold">{p.title}</p>
                    <p className="mt-0.5 line-clamp-1 text-sm text-muted">{p.body}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted">
                      {p.file && (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-steel px-2 py-1 text-blue-700">
                          <Icon name="clip" className="h-3.5 w-3.5" />{p.file.name}<span className="text-muted">({p.file.size})</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1"><Icon name="eye" className="h-3.5 w-3.5" />既読 {p.reads}</span>
                      <span className="inline-flex items-center gap-1"><Icon name="heart" className="h-3.5 w-3.5" />{p.likes}</span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        {/* today */}
        <Card title="今日の予定（全社）" icon="clock" action={<Link href="/portal/schedule" className="text-xs text-blue-600 hover:underline">週表示 →</Link>}>
          <ol className="relative space-y-3 px-5 py-4">
            {todays.length === 0 && <p className="py-6 text-center text-sm text-muted">今日の予定はありません</p>}
            {todays.map((e) => {
              const m = memberById(e.member);
              return (
                <li key={e.id} className="flex gap-3">
                  <span className="w-12 shrink-0 pt-0.5 font-num text-sm font-semibold text-muted">{e.allDay ? "終日" : e.start}</span>
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${eventStyle[e.type].dot}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium leading-snug">{e.title}</p>
                    <p className="text-xs text-muted">{m.name}{e.place ? ` · ${e.place}` : ""}{!e.allDay ? ` · 〜${e.end}` : ""}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* presence */}
        <Card title="在席状況" icon="home">
          <ul className="grid grid-cols-1 gap-1 p-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-steel">
                <Avatar member={m} dot />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-sm font-medium">{m.name}</p>
                  <p className="truncate text-[11px] text-muted">
                    <span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle ${statusStyle[m.status]}`} />
                    {m.status}{m.note ? ` · ${m.note}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        {/* kikou */}
        <Card title="最近の販売（機工マスター）" icon="box" className="lg:col-span-2" action={<Link href="/portal/kikou" className="text-xs text-blue-600 hover:underline">商品一覧 →</Link>}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-[11px] tracking-wider text-muted">
                <tr className="border-b border-line">
                  <th className="px-5 py-2.5 font-bold">日付</th><th className="px-3 font-bold">品番 / 品名</th><th className="px-3 font-bold">得意先</th>
                  <th className="px-3 text-right font-bold">数量</th><th className="px-3 text-right font-bold">売価</th><th className="px-5 text-right font-bold">粗利率</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {recentSales.map((s, i) => (
                  <tr key={i} className="hover:bg-steel/60">
                    <td className="px-5 py-3 font-num text-muted">{s.date.slice(5).replace("-", "/")}</td>
                    <td className="px-3">
                      <Link href={`/portal/kikou?code=${encodeURIComponent(s.p.code)}`} className="font-mono text-xs font-bold text-blue-700 hover:underline">{s.p.code}</Link>
                      <p className="text-xs text-muted">{s.p.name}</p>
                    </td>
                    <td className="px-3">{s.customer}</td>
                    <td className="px-3 text-right font-num">{s.qty}{s.p.unit}</td>
                    <td className="px-3 text-right font-num">{yen(s.price)}</td>
                    <td className="px-5 text-right font-num font-semibold text-emerald-700">{margin(s.p)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {alerts.length > 0 && (
            <div className="m-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
              <Icon name="alert" className="h-5 w-5 text-amber-600" />
              <span className="font-bold text-amber-900">発注点割れ</span>
              {alerts.map((p) => (
                <Link key={p.code} href={`/portal/kikou?code=${encodeURIComponent(p.code)}`} className="rounded-md bg-white px-2 py-1 text-xs text-amber-900 shadow-sm hover:underline">
                  {p.code} 在庫{p.stock}{p.unit}（発注点 {p.reorder}）
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* reports */}
      <Card title="未読の報告書（VS Navi）" icon="doc" action={<Link href={`/portal/reports?path=${encodeURIComponent(NIPPOU)}`} className="text-xs text-blue-600 hover:underline">日報フォルダ →</Link>}>
        <ul className="grid gap-px bg-line sm:grid-cols-3">
          {unread.slice(0, 6).map((r) => {
            const a = memberById(r.author);
            return (
              <li key={r.id} className="bg-white">
                <Link href={`/portal/reports?path=${encodeURIComponent(`${NIPPOU}/${r.author}`)}`} className="block h-full px-5 py-4 hover:bg-steel/60">
                <div className="flex items-center gap-2 text-xs text-muted">
                  <FileBadge name="x.doc" />
                  <span className="rounded bg-blue-50 px-1.5 py-0.5 font-bold text-blue-800">{r.kind}</span>
                  <span>{r.date.slice(5).replace("-", "/")}</span>
                </div>
                <p className="mt-2 font-bold">{r.title}</p>
                <p className="mt-0.5 line-clamp-2 text-sm text-muted">{r.body}</p>
                <p className="mt-2 text-xs text-muted">{a?.name ?? r.authorName}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

function QuickLink({ href, icon, label, primary }: { href: string; icon: string; label: string; primary?: boolean }) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition ${primary ? "bg-kohaku text-white hover:bg-kohaku-dark" : "border border-line bg-white hover:border-ai"}`}
    >
      <Icon name={icon} className="h-4 w-4" />{label}
    </Link>
  );
}

function Kpi({ icon, label, value, delta, note, good, warn }: { icon: string; label: string; value: string; delta: string; note: string; good?: boolean; warn?: boolean }) {
  return (
    <div className={`rounded-2xl border bg-white p-5 ${warn ? "border-amber-300" : "border-line"}`}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold tracking-wider text-muted">{label}</p>
        <span className={`grid h-8 w-8 place-items-center rounded-lg ${warn ? "bg-amber-100 text-amber-700" : "bg-blue-50 text-ai"}`}>
          <Icon name={icon} className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 font-num text-3xl font-bold tracking-tight">{value}</p>
      <p className="mt-1 text-xs">
        <span className={good ? "font-bold text-emerald-700" : warn ? "font-bold text-amber-700" : "font-bold text-ai"}>{delta}</span>
        <span className="text-muted"> · {note}</span>
      </p>
    </div>
  );
}
