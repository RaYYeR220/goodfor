import { Rolling } from "@/components/Rolling";
import { usd, usd4 } from "@/lib/format";
import s from "./app.module.css";

/** The shared line: available of limit, with what is outstanding. Accent marks the room left. */
export function Meter({
  limit,
  outstanding,
  available,
  size = "md",
  note,
}: {
  limit: string | number | null;
  outstanding: string | number | null;
  available: string | number | null;
  size?: "sm" | "md" | "lg";
  note?: string;
}) {
  const known = limit !== null && outstanding !== null && available !== null;
  const L = Number(limit ?? 0);
  const O = Number(outstanding ?? 0);
  const A = Number(available ?? 0);
  const span = Math.max(L, O, 1);
  return (
    <div className={`${s.meter} ${s[`m_${size}`]}`}>
      <div className={s.mTop}>
        <div className={s.mBig}>
          {known ? <Rolling text={usd4(A)} /> : <span className={s.mDash}>$—</span>}
          <span className={s.mOf}>
            available of <b className="mono">{known ? usd(L) : "—"}</b>
          </span>
        </div>
        <div className={s.mOwed}>
          outstanding
          <b className="mono">{known ? usd4(O) : "—"}</b>
        </div>
      </div>
      <div className={s.mBar} aria-hidden="true">
        {known && (
          <>
            <span className={s.mUsed} style={{ width: `${(Math.min(O, span) / span) * 100}%` }} />
            <span className={s.mAvail} style={{ left: `${(Math.min(O, span) / span) * 100}%`, width: `${(Math.min(A, span) / span) * 100}%` }} />
          </>
        )}
      </div>
      {note && <p className={s.mNote}>{note}</p>}
    </div>
  );
}
