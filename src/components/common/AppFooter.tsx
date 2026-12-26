import Heart from "../../images/heart.png";
import Murly from "../../images/MurlyLogo.png";

export default function AppFooter() {
  return (
    <footer className="flex items-center justify-center gap-1 border-t border-slate-200 bg-white px-4 py-2 text-xs text-slate-600">
      <span>Made with</span>
      <img src={Heart} alt="love" className="h-[11px] w-[11px] object-contain" />
      <span>by</span>
      <img src={Murly} alt="Murly" className="ml-0.5 h-[11px] w-[32px] object-contain" />
    </footer>
  );
}
