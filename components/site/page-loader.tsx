import { BrandMark } from "@/components/ui/brand-mark";

/*
 * Runs during HTML parse, before the loader paints.
 *
 * Everything the loader does is CSS keyframes, so it still completes and
 * clears itself if this never executes or if JS is blocked entirely. The
 * script only decides which of the two passes to run, and holds the scroll
 * for as long as that pass lasts.
 *
 * First arrival in a session gets the full draw. Every load after it — a
 * reload, a hard navigation, a link from outside — gets the same choreography
 * at roughly half the length and without the wordmark, so the brand still
 * lands but nobody sits through the whole thing twice. To make every load
 * identical, drop the `loader-brief` branch; to suppress it after the first,
 * add `loader-skip` there instead.
 */
const INTRO_SCRIPT = `(function(){try{
var d=document.documentElement;
if(matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('loader-skip');return}
var first=sessionStorage.getItem('ar-intro')!=='1';
sessionStorage.setItem('ar-intro','1');
if(!first)d.classList.add('loader-brief');
d.classList.add('loader-busy');
setTimeout(function(){d.classList.remove('loader-busy')},first?2700:1400);
}catch(e){}})();`;

/**
 * The mark is a bezier drawn with its control points and construction guide
 * left visible — so the intro is simply that drawing happening: the guide
 * extends between the two points, the points land, the curve strokes itself
 * along them, and the plate lifts.
 */
export function PageLoader() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
      <div className="page-loader" role="presentation" aria-hidden="true">
        <div className="page-loader__inner">
          <BrandMark drawn={false} className="size-20 text-brand-400 sm:size-24" />
          <span className="page-loader__wordmark">
            <span className="page-loader__name">ADDRESS</span>
            <span className="page-loader__sub">REALTY</span>
          </span>
        </div>
      </div>
    </>
  );
}
