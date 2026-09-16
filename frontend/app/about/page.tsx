export default function AboutPage() {
  return (
    <main className="pt-[60px] min-h-screen bg-stone-50">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <p className="text-[11px] font-semibold uppercase tracking-[2px] text-amber-600 mb-3">About</p>
        <h1 className="font-serif text-4xl font-light text-stone-900 mb-8">About TaraHarAutsav</h1>
        <div className="space-y-5 text-stone-600 leading-relaxed">
          <p>
            TaraHarAutsav is a premium hospitality and experience platform based in Nepal. We bring together
            three experiences under one roof — hand-picked stays, unforgettable events, and curated local
            products.
          </p>
          <p>
            From boutique hotels in Pokhara to heritage houses in Patan, from live music to artisan marketplaces,
            our goal is simple: make discovering and booking the best of Nepal effortless.
          </p>
          <h2 className="font-serif text-2xl font-light text-stone-900 pt-4">What we do</h2>
          <ul className="space-y-3">
            <li>
              <strong className="text-stone-800">Hotels &amp; Rooms</strong> — Verified properties with
              transparent pricing and flexible booking.
            </li>
            <li>
              <strong className="text-stone-800">Events &amp; Tickets</strong> — QR-based digital ticketing for
              festivals, concerts and community gatherings.
            </li>
            <li>
              <strong className="text-stone-800">Curated Products</strong> — Local crafts, teas, coffees and
              souvenirs, shipped across the country.
            </li>
          </ul>
          <h2 className="font-serif text-2xl font-light text-stone-900 pt-4">Our promise</h2>
          <p>
            Secure payments, honest pricing, and local support you can reach out to any time. We are proudly
            built in Nepal, for everyone who loves it.
          </p>
        </div>
      </div>
    </main>
  );
}
