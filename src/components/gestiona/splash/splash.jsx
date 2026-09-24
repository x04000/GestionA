import { useEffect, useState } from "react";
import "./splash.css"
import { Progress } from "../../ui/progress"
import logo from "../../../assets/midnight.png"

const Splash = ({ setShowSplash }) => {
    const [progress, setProgress] = useState(0);
    const [isClosing, setIsClosing] = useState(false);

    useEffect(() => {
        const duration = 600;
        const start = performance.now();

        const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

        const updateProgress = (now) => {
            const elapsed = now - start;
            const t = Math.min(elapsed / duration, 1);
            const eased = easeOutCubic(t);
            const nextProgress = eased * 100;

            setProgress(nextProgress);

            if (t < 1) {
                requestAnimationFrame(updateProgress);
            } else {
                setIsClosing(true);
                setTimeout(() => {
                    setShowSplash(false);
                }, 400);
            }
        };

        const frameId = requestAnimationFrame(updateProgress);

        return () => cancelAnimationFrame(frameId);
    }, [setShowSplash]);

    return (
        <div className={`center splashRoot ${isClosing ? "closing" : ""}`}>
            <div className="brand">
                <img src={logo} className="splashLogo"/>

                <div className="gradientflow-demo">
                    <span className="gradientflow-text">
                        GestionA
                    </span>
                </div>
            </div>

            <br />

            <Progress value={progress} className="w-[60%]" />
        </div>
    )
}

export default Splash;
