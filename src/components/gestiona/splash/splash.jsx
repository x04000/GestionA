import { useEffect, useState } from "react";
import logo from "../../../assets/brand-logo.webp";
import { BrandBanner } from "../shared/auth-layout";
import "./splash.css";

export default function Splash({ onDone }) {
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const close = window.setTimeout(() => setClosing(true), 350);
    const done = window.setTimeout(onDone, 600);
    return () => {
      window.clearTimeout(close);
      window.clearTimeout(done);
    };
  }, [onDone]);

  return (
    <div className={`splash ${closing ? "closing" : ""}`}>
      <img
        src={logo}
        width="256"
        height="260"
        alt=""
        className="size-14 object-contain brand-mark"
      />
      <BrandBanner className="w-48" />
    </div>
  );
}
