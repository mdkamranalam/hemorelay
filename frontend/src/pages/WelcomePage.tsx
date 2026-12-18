import { ArrowDown, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import DoctorsScientistsIllustration from "../components/DoctorsScientistsIllustration";

export default function WelcomePage() {
  const navigate = useNavigate();

  const goNext = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    navigate("/match");
  };

  return (
    <div className="relative flex-1 grid grid-cols-1 md:grid-cols-12 items-center gap-6 md:gap-10 min-h-[500px] py-4 select-none animate-phase-in">
      {/* Left Side: Animated Doctors & Scientists Illustration */}
      <div className="md:col-span-6 flex items-center justify-center">
        <DoctorsScientistsIllustration />
      </div>

      {/* Right Side: Welcome Editorial Copy & CTA */}
      <div className="md:col-span-6 flex flex-col items-start text-left md:pl-4 lg:pl-8 max-w-lg mx-auto md:mx-0">
        <div className="text-xs font-mono uppercase tracking-[0.2em] text-ink-400">
          HEMORELAY // PRECISION BLOOD NETWORK
        </div>

        <h1 className="mt-3 text-4xl sm:text-[46px] font-normal tracking-tight text-ink-900 leading-[1.12]">
          The Future
          <br />
          of Blood Relay
        </h1>

        <p className="mt-5 text-[15px] font-light text-ink-500 leading-relaxed max-w-md">
          HemoRelay isn&apos;t just a stock directory. It is the next step in
          expiry-first blood matching and cold-chain transfer, built for
          licensed blood banks and clinical teams.
        </p>

        <div className="mt-7 flex flex-col items-start gap-3">
          <button
            type="button"
            onClick={goNext}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-crimson-600 hover:bg-crimson-700 text-white text-xs font-medium tracking-wide shadow-sm transition-all duration-300 hover:-translate-y-0.5"
          >
            Open Shortage Matcher
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={goNext}
            className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.14em] text-ink-400 hover:text-ink-900 transition-colors duration-300 cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
            Scroll or click to enter
          </button>
        </div>
      </div>
    </div>
  );
}
