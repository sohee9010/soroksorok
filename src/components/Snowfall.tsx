import styles from "./Snowfall.module.css";

/** 화면 위쪽에 조용히 내리는 눈. 장식이므로 보조기기에는 숨긴다 */
const FLAKES = [
  { left: 6, size: 5, delay: 0, duration: 11 },
  { left: 18, size: 3, delay: 4, duration: 9 },
  { left: 29, size: 4, delay: 1.5, duration: 13 },
  { left: 41, size: 3, delay: 6, duration: 10 },
  { left: 53, size: 6, delay: 2.5, duration: 14 },
  { left: 64, size: 3, delay: 7.5, duration: 9.5 },
  { left: 75, size: 4, delay: 0.8, duration: 12 },
  { left: 86, size: 3, delay: 5, duration: 10.5 },
  { left: 94, size: 5, delay: 3, duration: 13.5 },
];

export default function Snowfall() {
  return (
    <div className={styles.sky} aria-hidden="true">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className={styles.flake}
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            animationDelay: `${f.delay}s`,
            animationDuration: `${f.duration}s`,
          }}
        />
      ))}
    </div>
  );
}
