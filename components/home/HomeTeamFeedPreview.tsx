"use client";

import Link from "next/link";
import { LoaderCircle, Medal } from "lucide-react";
import TeamFeedBadgeCards from "@/components/team-feed/TeamFeedBadgeCards";
import { useCallback, useEffect, useRef, useState } from "react";
import type { TeamFeedItem } from "@/lib/team-feed";
import TeamFeedComments from "@/components/team-feed/TeamFeedComments";
import { useI18n } from "@/components/i18n/I18nProvider";
import type { AppLocale } from "@/lib/i18n/config";
import { trackProductEvent } from "@/components/ProductAnalyticsTracker";

function formatDate(value: string, locale: AppLocale) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", {
    timeZone: "Europe/Berlin",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(value));
}

export default function HomeTeamFeedPreview({
  items: initialItems,
  initialOffset,
  initialHasMore,
}: {
  items: TeamFeedItem[];
  initialOffset: number;
  initialHasMore: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [offset, setOffset] = useState(initialOffset);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [reactionBusy, setReactionBusy] = useState<string | null>(null);
  const [openReactions, setOpenReactions] = useState<string | null>(null);
  const [reactionNames,setReactionNames]=useState<Array<{reaction:string;name:string}>>([]);
  const [reactionNamesLoading,setReactionNamesLoading]=useState(false);
  const showReactionNames=async(feedId:string)=>{if(openReactions===feedId){setOpenReactions(null);return;}setOpenReactions(feedId);setReactionNames([]);setReactionNamesLoading(true);try{const res=await fetch(`/api/team-feed/reactions?feedId=${encodeURIComponent(feedId)}`,{cache:"no-store"});if(!res.ok)throw new Error("lookup_failed");const data=await res.json();setReactionNames(data.reactions??[]);}catch{setReactionNames([]);}finally{setReactionNamesLoading(false);}};
  const [reactionBoom, setReactionBoom] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const { locale, t } = useI18n();

  const toggleReaction = async (itemId: string, reaction: string) => {
    if (reactionBusy === itemId) return;

    setReactionBusy(itemId);
    const previous = items;
    const target = items.find((item) => item.id === itemId);
    const willActivate = !(target?.myReactions ?? []).includes(reaction);
    if (willActivate) {
      setReactionBoom(itemId);
      window.setTimeout(() => setReactionBoom((current) => current === itemId ? null : current), 650);
    }

    setItems((current) =>
      current.map((item) => {
        if (item.id !== itemId) return item;

        const currentReactions = item.myReactions ?? [];
        const alreadyActive = currentReactions.includes(reaction);
        const reactions = { ...(item.reactions ?? {}) };

        for (const currentReaction of currentReactions) {
          reactions[currentReaction] = Math.max(
            0,
            (reactions[currentReaction] ?? 0) - 1,
          );
        }

        if (!alreadyActive) {
          reactions[reaction] = (reactions[reaction] ?? 0) + 1;
        }

        return {
          ...item,
          reactions,
          myReactions: alreadyActive ? [] : [reaction],
        };
      }),
    );

    try {
      const response = await fetch("/api/team-feed/reactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedId: itemId, reaction }),
      });

      if (!response.ok) throw new Error("reaction_failed");
    } catch {
      setItems(previous);
    } finally {
      setReactionBusy(null);
    }
  };

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;

    setLoading(true);

    try {
      const response = await fetch(
        `/api/team-feed?offset=${offset}&limit=8`,
        { cache: "no-store" },
      );

      if (!response.ok) {
        throw new Error(t("teamFeed.loadMoreFailed"));
      }

      const payload = (await response.json()) as {
        items?: TeamFeedItem[];
        nextOffset?: number | null;
        hasMore?: boolean;
      };

      const nextItems = payload.items ?? [];

      setItems((currentItems) => {
        const knownIds = new Set(currentItems.map((item) => item.id));
        return [
          ...currentItems,
          ...nextItems.filter((item) => !knownIds.has(item.id)),
        ];
      });

      setHasMore(payload.hasMore === true);
      setOffset(
        typeof payload.nextOffset === "number"
          ? payload.nextOffset
          : offset + nextItems.length,
      );
    } catch (error) {
      console.error(error);
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  }, [hasMore, loading, offset, t]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore();
        }
      },
      { rootMargin: "500px 0px" },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);


  return (
    <>
      <section className="rounded-2xl border border-slate-200/90 bg-white px-4 py-4">
        <div>
          <h2 className="text-base font-bold tracking-tight text-slate-900">
            {t("teamFeed.title")}
          </h2>
          <div className="mt-0.5 text-[10px] font-medium text-slate-400">
            {t("teamFeed.subtitle")}
          </div>
        </div>

        {items.length > 0 ? (
          <div className="mt-2 divide-y divide-slate-100">
            {items.map((item) => {
              if (item.kind === "badge" && item.badgeKey) {
                return (
                  <div key={item.id} className="px-1 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link href={item.href} onClick={()=>trackProductEvent("compare_open",{kind:item.kind})} className="text-sm font-black text-slate-900 hover:text-cyan-700">{item.actorName??item.title}</Link>
                        <p className="mt-0.5 text-xs font-semibold text-slate-600">{locale==="de"?"Hat neue Badges freigeschaltet":"Unlocked new badges"}</p>
                      </div>
                      <span className="shrink-0 text-[10px] font-bold text-slate-400">{formatDate(item.occurredAt,locale)}</span>
                    </div>
                    <TeamFeedBadgeCards badgeKeys={item.badgeKeys?.length?item.badgeKeys:[item.badgeKey]} actorName={item.actorName}/>
                    <div className="mt-2"><button type="button" aria-pressed={item.myReactions?.includes("glueckwunsch")===true} disabled={reactionBusy===item.id} onClick={()=>void toggleReaction(item.id,"glueckwunsch")} className={`rounded-full border px-3 py-1 text-[11px] font-bold ${item.myReactions?.includes("glueckwunsch")?"bg-cyan-500 text-white border-cyan-500":"bg-white text-slate-600 border-slate-200"}`}>🙌 {locale==="de"?"Glückwunsch":"Congrats"} {(item.reactions?.glueckwunsch??0)>0?item.reactions?.glueckwunsch:""}</button>{(item.reactions?.glueckwunsch??0)>0&&<button type="button" onClick={()=>void showReactionNames(item.id)} className="ml-2 text-xs font-semibold text-cyan-700 underline">{locale==="de"?"Wer hat reagiert?":"Who reacted?"}</button>}</div>
                    {openReactions===item.id&&<div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">{reactionNamesLoading?"Lade Reaktionen …":reactionNames.length?reactionNames.map((r,i)=><div key={i} className="py-1"><span className="font-semibold">{r.name}</span> · {r.reaction==="glueckwunsch"?"Glückwunsch":r.reaction==="biermaschine"?"Feier ich":r.reaction==="geilo"?"Geilo":r.reaction==="daumen_hoch"?"👍":r.reaction}</div>):"Noch keine Reaktionen"}</div>}
                    <div className="mt-2"><TeamFeedComments feedId={item.id} initialCommentCount={item.commentCount ?? 0} initialComments={item.recentComments}/></div>
                  </div>
                );
              }

              if (item.kind === "birthday" || item.kind === "beer" || item.kind === "late_rsvp") {
                const options = item.kind === "beer"
                  ? [{ key: "biermaschine", label: locale === "de" ? "FEIER ICH" : "LOVE IT" }]
                  : item.kind === "late_rsvp"
                    ? [
                        { key: "daumen_hoch", label: "👍" },
                        { key: "geilo", label: locale === "de" ? "GEILO 😄" : "NICE 😄" },
                      ]
                    : [{ key: "glueckwunsch", label: locale === "de" ? "GLÜCKWUNSCH" : "CONGRATS" }];

                return (
                  <div key={item.id} className="px-1 py-3">
                    <div className="flex items-start gap-2.5 rounded-xl px-1 py-1">
                      <div className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] ring-1 ring-inset ${item.kind === "beer" ? "bg-amber-50 text-amber-700 ring-amber-100/80" : item.kind === "late_rsvp" ? "bg-cyan-50 text-cyan-700 ring-cyan-100/80" : "bg-rose-50 text-rose-600 ring-rose-100/80"}`}>
                        {item.kind === "beer" ? "🍺" : item.kind === "late_rsvp" ? "⏰" : "🎂"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-bold leading-[18px] tracking-[-0.01em] text-slate-900">
                          {item.title}
                        </div>
                        <div className="mt-px text-[10px] font-medium leading-4 text-slate-400">
                          {item.body}
                        </div>
                      </div>
                      <div className="shrink-0 pt-0.5 text-[9px] font-semibold text-slate-300">
                        {formatDate(item.occurredAt, locale)}
                      </div>
                    </div>

                    <div className="relative ml-[38px] mt-2 flex flex-wrap gap-1.5">
                      {reactionBoom === item.id ? (
                        <span className="pointer-events-none absolute left-7 top-3 z-20 h-0 w-0">
                          <span className="absolute -left-7 -top-7 h-14 w-14 animate-ping rounded-full border-2 border-cyan-400/70" />
                          <span className="absolute -left-1 -top-7 h-2 w-2 animate-bounce rounded-full bg-cyan-400" />
                          <span className="absolute left-6 -top-3 h-1.5 w-1.5 animate-ping rounded-full bg-amber-400" />
                          <span className="absolute -left-7 top-3 h-2 w-2 animate-ping rounded-full bg-cyan-300" />
                          <span className="absolute left-4 top-5 h-1.5 w-1.5 animate-bounce rounded-full bg-amber-300" />
                        </span>
                      ) : null}
                      {options.map(({ key, label }) => {
                        const count = item.reactions?.[key] ?? 0;
                        const active = item.myReactions?.includes(key) === true;
                        const busy = reactionBusy === item.id;
                        return (
                          <button
                            key={key}
                            type="button"
                            aria-pressed={active}
                            disabled={busy}
                            onClick={() => void toggleReaction(item.id, key)}
                            className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[10px] transition duration-150 active:scale-90 ${active ? `${reactionBoom === item.id ? "scale-125" : "scale-[1.04]"} border-cyan-500 bg-cyan-500 font-extrabold uppercase tracking-[0.02em] text-white shadow-[0_4px_12px_rgba(6,182,212,0.24)] ring-2 ring-cyan-100` : "border-slate-200 bg-white font-semibold text-slate-500 shadow-sm hover:border-slate-300 hover:text-slate-700"}`}
                          >
                            <span>{active ? "🙌 " : ""}{label}</span>
                            {count > 0 ? (
                              <span className={`min-w-[14px] rounded-full px-1 text-center text-[9px] font-bold tabular-nums ${active ? "bg-white/90 text-cyan-700" : "bg-slate-100 text-slate-400"}`}>
                                {count}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                      {(Object.values(item.reactions??{}).reduce((a,b)=>a+b,0)>0)&&<button type="button" onClick={()=>void showReactionNames(item.id)} className="ml-1 min-h-7 px-2 text-xs font-semibold text-cyan-700 underline underline-offset-2">{locale==="de"?"Wer hat reagiert?":"Who reacted?"}</button>}
                    </div>
                    {openReactions===item.id&&<div className="ml-[38px] mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">{reactionNamesLoading?"Lade Reaktionen …":reactionNames.length?reactionNames.map((r,i)=><div key={i} className="py-1"><span className="font-semibold">{r.name}</span> · {r.reaction==="glueckwunsch"?"Glückwunsch":r.reaction==="biermaschine"?"Feier ich":r.reaction==="geilo"?"Geilo":r.reaction==="daumen_hoch"?"👍":r.reaction}</div>):"Noch keine Reaktionen"}</div>}
                    <div className="ml-[38px]"><TeamFeedComments feedId={item.id} initialCommentCount={item.commentCount ?? 0} initialComments={item.recentComments}/></div>
                  </div>
                );
              }

              return (
                <div key={item.id} className="py-2">
                <Link
                  href={item.href}
                  onClick={() => trackProductEvent("team_feed_open", { kind: item.kind })}
                  className="flex items-center gap-3 px-1 py-3 transition hover:bg-slate-50/70"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Medal className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-slate-900">
                      {item.title}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] font-normal text-slate-500">
                      {item.body}
                    </div>
                  </div>

                  <div className="shrink-0 text-[10px] font-bold text-slate-400">
                    {formatDate(item.occurredAt, locale)}
                  </div>
                </Link>
                <TeamFeedComments feedId={item.id} initialCommentCount={item.commentCount ?? 0} initialComments={item.recentComments}/>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-3 text-xs font-semibold text-slate-500">
            {t("teamFeed.empty")}
          </div>
        )}

        {hasMore ? (
          <div
            ref={sentinelRef}
            className="flex min-h-8 items-center justify-center pt-2 text-slate-400"
            aria-live="polite"
          >
            {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
          </div>
        ) : null}
      </section>

    </>
  );
}
