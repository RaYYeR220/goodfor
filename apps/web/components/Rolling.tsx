import styles from "./Rolling.module.css";

const DIGITS = "0123456789".split("");

/** Text whose digits roll to their new value; only the digits that change move. */
export function Rolling({ text, className }: { text: string; className?: string }) {
  const chars = [...text];
  return (
    <span className={`${styles.roll} ${className ?? ""}`}>
      <span className="sr">{text}</span>
      <span aria-hidden="true" className={styles.vis}>
        {chars.map((c, i) => {
          const key = `${chars.length - i}`;
          if (/\d/.test(c)) {
            return (
              <span className={styles.dg} key={key}>
                <span className={styles.strip} style={{ transform: `translateY(${-Number(c)}em)` }}>
                  {DIGITS.map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </span>
              </span>
            );
          }
          return (
            <span className={styles.ch} key={key}>
              {c}
            </span>
          );
        })}
      </span>
    </span>
  );
}
