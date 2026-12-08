import { useEffect, useState } from "react";

/** Cuenta regresiva en vivo hasta `hasta` (segundos unix). */
export function CuentaRegresiva({ hasta }: { hasta: bigint | number }) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setAhora(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  let resto = Math.max(0, Math.floor(Number(hasta) - ahora / 1000));
  const d = Math.floor(resto / 86_400);
  resto -= d * 86_400;
  const h = Math.floor(resto / 3_600);
  resto -= h * 3_600;
  const m = Math.floor(resto / 60);
  const s = resto - m * 60;
  const dos = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="cuenta" aria-label="Tiempo restante">
      <span>
        {d}
        <small>DÍAS</small>
      </span>
      <span>
        {dos(h)}
        <small>HRS</small>
      </span>
      <span>
        {dos(m)}
        <small>MIN</small>
      </span>
      <span>
        {dos(s)}
        <small>SEG</small>
      </span>
    </div>
  );
}
