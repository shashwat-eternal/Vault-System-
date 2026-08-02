interface VaultDialProps {
  turns: number;
  unlocking?: boolean;
}

const TICKS = Array.from({ length: 24 });

export function VaultDial({ turns, unlocking }: VaultDialProps) {
  const angle = (turns * 47) % 360;

  return (
    <svg
      className={`vault-dial${unlocking ? " unlocking" : ""}`}
      width="120"
      height="120"
      viewBox="0 0 120 120"
      role="img"
      aria-label="Vault dial"
    >
      <circle className="plate" cx="60" cy="60" r="52" />
      {TICKS.map((_, i) => {
        const a = (i / TICKS.length) * 360;
        const major = i % 6 === 0;
        const r1 = major ? 38 : 42;
        const r2 = 48;
        const rad = (a * Math.PI) / 180;
        return (
          <line
            key={i}
            className={`tick${major ? " major" : ""}`}
            x1={60 + r1 * Math.sin(rad)}
            y1={60 - r1 * Math.cos(rad)}
            x2={60 + r2 * Math.sin(rad)}
            y2={60 - r2 * Math.cos(rad)}
          />
        );
      })}
      <line
        className="needle"
        x1="60"
        y1="60"
        x2="60"
        y2="26"
        style={{ transform: `rotate(${angle}deg)` }}
      />
      <circle className="hub" cx="60" cy="60" r="4.5" />
    </svg>
  );
}
