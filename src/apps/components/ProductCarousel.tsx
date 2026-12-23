import { useEffect, useRef, useState } from "preact/hooks";
import type { AutoScrollType } from "embla-carousel-auto-scroll";
import EmblaCarousel from "embla-carousel";
import AutoScroll from "embla-carousel-auto-scroll";

export interface CarouselProduct {
  slug: string;
  title: string;
  image?: string | null;
}

/** Embla needs more slide width than the viewport to loop; short lists are repeated up to this many cards. */
const MIN_SLIDES = 10;
/** Pause after the last touch / hover / focus before auto-scroll resumes. */
const RESUME_DELAY_MS = 1200;

/**
 * Sync component (hooks) - hydrated by `hydrate-client.ts`. Embla only
 * transforms the track and never adds/removes slides, so the SSR markup stays
 * valid. The repeated slides (for short lists) are `aria-hidden` + unfocusable.
 * Auto-scroll pauses on touch / hover / focus and resumes `RESUME_DELAY_MS` after release.
 */
export function ProductCarousel({ products }: { products: CarouselProduct[] }) {
  const viewport = useRef<HTMLDivElement>(null);
  const player = useRef<AutoScrollType | null>(null);
  /** True while the user (or prefers-reduced-motion) wants it stopped; hover/touch resume logic must respect it. */
  const held = useRef(false);
  const [paused, setPaused] = useState(false);
  const toggle = () => {
    const next = !held.current;
    held.current = next;
    setPaused(next);
    if (next) player.current?.stop();
    else player.current?.play();
  };
  useEffect(() => {
    const node = viewport.current;
    if (!node || products.length === 0) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    held.current = motion.matches;
    setPaused(motion.matches);
    const autoScroll = AutoScroll({
      speed: 0.8,
      startDelay: 0,
      stopOnInteraction: true,
      stopOnMouseEnter: true,
      stopOnFocusIn: false,
      playOnInit: !motion.matches,
    });
    const embla = EmblaCarousel(node, { loop: true, align: "start", dragFree: true, containScroll: false }, [autoScroll]);
    player.current = autoScroll;
    // The plugin's own resume relies on Embla's "settle" event, which never fires for a tap that doesn't move the
    // track - so touch would stay paused forever. Resume explicitly a moment after the pointer is released instead.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cancel = () => clearTimeout(timer);
    const resume = () => {
      cancel();
      if (held.current) return;
      timer = setTimeout(() => {
        const hovering = window.matchMedia("(hover: hover)").matches && node.matches(":hover");
        if (!hovering && !node.querySelector(":focus-visible")) autoScroll.play();
      }, RESUME_DELAY_MS);
    };
    // Only keyboard focus pauses; a mouse click also focuses the link and must not pin the carousel stopped.
    const onFocusIn = () => {
      if (node.querySelector(":focus-visible")) {
        cancel();
        autoScroll.stop();
      }
    };
    // Follows the OS setting live: reduced motion stops it, turning it off lets it run again.
    const onMotionChange = () => {
      held.current = motion.matches;
      setPaused(motion.matches);
      if (motion.matches) {
        cancel();
        autoScroll.stop();
      } else resume();
    };
    motion.addEventListener("change", onMotionChange);
    embla.on("pointerDown", cancel);
    embla.on("pointerUp", resume);
    node.addEventListener("mouseleave", resume);
    node.addEventListener("focusout", resume);
    node.addEventListener("mouseenter", cancel);
    node.addEventListener("focusin", onFocusIn);
    return () => {
      cancel();
      motion.removeEventListener("change", onMotionChange);
      player.current = null;
      node.removeEventListener("mouseleave", resume);
      node.removeEventListener("focusout", resume);
      node.removeEventListener("mouseenter", cancel);
      node.removeEventListener("focusin", onFocusIn);
      embla.destroy();
    };
  }, [products.length]);

  if (products.length === 0) return null;
  const repeats = Math.ceil(MIN_SLIDES / products.length);
  const slides = Array.from({ length: repeats * products.length }, (_, i) => ({
    product: products[i % products.length]!,
    clone: i >= products.length,
    index: i,
  }));
  return (
    <div>
    <div ref={viewport} class="product-carousel overflow-hidden" role="region" aria-roledescription="carousel" aria-label="Sản phẩm">
      <div class="flex touch-pan-y">
        {slides.map(({ product, clone, index }) => (
          <div
            key={index}
            class="min-w-0 flex-none basis-[68%] pr-4 sm:basis-1/3 lg:basis-1/4"
            aria-hidden={clone ? "true" : undefined}
          >
            <a
              href={`/san-pham/${product.slug}`}
              tabIndex={clone ? -1 : undefined}
              draggable={false}
              class="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white hover:border-sky-300"
            >
              <div class="relative aspect-square w-full bg-white">
                {product.image ? (
                  <img
                    src={product.image}
                    alt={clone ? "" : product.title}
                    loading={index < 6 ? "eager" : "lazy"}
                    decoding="async"
                    draggable={false}
                    class="absolute inset-0 h-full w-full object-contain p-3"
                  />
                ) : (
                  <div class="absolute inset-3 rounded-xl bg-sky-50" />
                )}
              </div>
              <h3 class="line-clamp-2 h-14 px-4 pt-1 pb-4 text-center text-sm font-semibold text-slate-900">
                {product.title}
              </h3>
            </a>
          </div>
        ))}
      </div>
    </div>
    <div class="mt-3 flex justify-end pr-4">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={paused}
        class="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 hover:border-sky-300 hover:text-sky-900"
      >
        {paused ? "Chạy tiếp" : "Tạm dừng"}
      </button>
    </div>
    </div>
  );
}
