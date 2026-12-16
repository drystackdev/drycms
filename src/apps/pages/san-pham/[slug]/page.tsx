export default async function ProductDetailPage({ params }: { params: { slug: string } }) {
  const product = await dry().collection("product").get(params.slug);

  if (!product) {
    return (
      <div class="mx-auto max-w-5xl px-4 py-24 text-center">
        <h1 class="text-2xl font-bold text-slate-900">Không tìm thấy sản phẩm</h1>
        <p class="mt-2 text-sm text-slate-600">Sản phẩm này có thể đã bị gỡ hoặc đường dẫn không đúng.</p>
        <a href="/san-pham" class="mt-6 inline-block text-sm font-medium text-sky-900 hover:underline">
          ← Quay lại Sản phẩm
        </a>
      </div>
    );
  }

  return (
    <article class="mx-auto max-w-5xl px-4 py-16">
      <a href="/san-pham" class="text-sm font-medium text-sky-900 hover:underline">
        ← Quay lại Sản phẩm
      </a>

      <div class="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 class="text-3xl font-bold text-slate-900 sm:text-4xl">{product.title}</h1>
          <p class="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">{product.excerpt}</p>
        </div>
        <a
          href="/contact"
          class="shrink-0 rounded-full bg-sky-700 px-6 py-3 text-center text-sm font-semibold text-white hover:bg-sky-900"
        >
          Tư vấn
        </a>
      </div>

      {product.image ? (
        <img src={product.image} alt={product.title} class="mt-8 h-64 w-full rounded-2xl object-cover sm:h-96" />
      ) : null}

      {/* `content` is admin-authored richtext, same trust boundary as blogs/[slug]/page.tsx. */}
      <div
        class="dry-richtext mt-8 space-y-4 text-sm leading-relaxed text-slate-700 sm:text-base"
        dangerouslySetInnerHTML={{ __html: product.content }}
      />

      <div class="relative isolate mt-12 flex flex-col items-center gap-3 overflow-hidden rounded-2xl bg-sky-700 px-8 py-10 text-center text-white">
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 -z-10 opacity-15"
          style={{ backgroundImage: "radial-gradient(circle, #ffffff 1.5px, transparent 1.6px)", backgroundSize: "20px 20px" }}
        />
        <h2 class="text-xl font-bold">Bạn quan tâm {product.title}?</h2>
        <p class="max-w-xl text-sm leading-relaxed text-sky-50">
          Liên hệ để được tư vấn riêng tư, tận tâm và phù hợp với nhu cầu của bạn.
        </p>
        <a href="/contact" class="rounded-full bg-white px-6 py-3 text-sm font-semibold text-sky-900 hover:bg-sky-50">
          Tư vấn
        </a>
      </div>
    </article>
  );
}
