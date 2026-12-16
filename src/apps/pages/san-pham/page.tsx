export default async function ProductsPage() {
  const { rows: products } = await dry().collection("product").list({
    select: { slug: true, title: true, excerpt: true, image: true, sortOrder: true },
    sort: { field: "sortOrder", dir: "asc" },
  });

  return (
    <div class="mx-auto max-w-6xl px-4 py-16">
      <div class="max-w-2xl">
        <span class="rounded-full bg-sky-100 px-4 py-1 text-sm font-medium text-sky-900">Sản phẩm</span>
        <h1 class="mt-4 text-3xl font-bold text-slate-900 sm:text-4xl">Sản phẩm và dịch vụ</h1>
        <p class="mt-3 text-sm leading-relaxed text-slate-600">
          Giới thiệu các sản phẩm, dịch vụ hỗ trợ. Liên hệ để được tư vấn riêng tư và phù hợp với bạn.
        </p>
      </div>

      {products.length === 0 ? (
        <p class="mt-10 rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
          Chưa có sản phẩm nào được đăng.
        </p>
      ) : (
        <div class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <div key={product.slug} class="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <a href={`/san-pham/${product.slug}`} class="block">
                {product.image ? (
                  <img src={product.image} alt={product.title} class="h-44 w-full object-cover" />
                ) : (
                  <div class="h-44 bg-sky-50" />
                )}
              </a>
              <div class="flex flex-1 flex-col space-y-2 p-5">
                <a href={`/san-pham/${product.slug}`} class="text-base font-semibold text-slate-900 hover:text-sky-900">
                  {product.title}
                </a>
                <p class="flex-1 text-sm leading-relaxed text-slate-600">{product.excerpt}</p>
                <div class="flex items-center gap-3 pt-2">
                  <a
                    href={`/san-pham/${product.slug}`}
                    class="text-sm font-medium text-sky-900 hover:underline"
                  >
                    Xem chi tiết
                  </a>
                  <a
                    href="/contact"
                    class="ml-auto rounded-full bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-900"
                  >
                    Tư vấn
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
