import { BrandMark } from "@/components/ui/brand-mark";

/*
 * Runs during HTML parse, before the loader paints.
 *
 * Everything the loader does is CSS keyframes, so it still completes and
 * clears itself if this never executes or if JS is blocked entirely. The
 * script only adds the two things CSS cannot decide on its own: whether this
 * is a repeat view within the session, and the scroll lock while the plate
 * is up.
 */
const INTRO_SCRIPT = `(function(){try{
var d=document.documentElement;
if(sessionStorage.getItem('ar-intro')==='1'){d.classList.add('loader-skip');return}
sessionStorage.setItem('ar-intro','1');
if(matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('loader-skip');return}
d.classList.add('loader-busy');
setTimeout(function(){d.classList.remove('loader-busy')},2700);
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
