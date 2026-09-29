import Link from 'next/link';

export default function AboutPage() {
  return (
    <div className="pt-24 min-h-screen bg-[#FAF8F5]">
      {/* ── Editorial Header ─────────────────────────────────────────────── */}
      <div className="bg-[#0E0F12] pt-24 pb-16 sm:pb-20 px-6 sm:px-8 border-b border-white/10 relative overflow-hidden">
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.25em] uppercase text-[#DFBF7A] mb-3 block">
            Heritage &amp; Vision
          </span>
          <h1 className="font-serif text-4xl sm:text-6xl font-light text-white leading-tight">
            The Art of Nepalese Hospitality
          </h1>
          <p className="text-white/60 text-sm sm:text-base font-light mt-3 max-w-xl mx-auto leading-relaxed">
            Inspired by the timeless editorial grace of international resort icons, Tarahara Utsav unifies world-class accommodations, vibrant cultural festivals, and bespoke regional treasures.
          </p>
        </div>
      </div>

      {/* ── Editorial Story Body ─────────────────────────────────────────── */}
      <div className="max-w-4xl mx-auto px-6 sm:px-8 py-16 sm:py-24 space-y-16">
        {/* Intro Manifesto */}
        <div className="border-b border-[#E6E1D8] pb-12">
          <span className="editorial-pretitle">Our Purpose</span>
          <h2 className="editorial-title mb-6">
            Curating Nepal's finest sanctuaries and cultural moments.
          </h2>
          <div className="space-y-4 text-stone-600 font-light leading-relaxed text-base">
            <p>
              Tarahara Utsav was created to answer a fundamental aspiration: that travelers seeking the supreme cultural spirit of Nepal should experience it with absolute refinement, transparency, and hospitality.
            </p>
            <p>
              From the serene high ridges of Pokhara to the historic courtyards of Patan, we carefully vet every residence in our portfolio. We partner with celebrated artists to host headline festivals, and collaborate with regional master artisans to make genuine handcrafted treasures accessible to discerning patrons worldwide.
            </p>
          </div>
        </div>

        {/* Pillars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-12 border-b border-[#E6E1D8]">
          <div className="bg-white border border-[#E6E1D8] p-6 rounded-[2px]">
            <span className="text-2xl text-[#C5A059] block mb-3">🏨</span>
            <h3 className="font-serif text-xl font-normal text-[#181716] mb-2">Verified Suites</h3>
            <p className="text-xs text-stone-500 font-light leading-relaxed">
              Transparent rate entitlements, flexible arrival terms, and strict quality verification for every partner property.
            </p>
          </div>

          <div className="bg-white border border-[#E6E1D8] p-6 rounded-[2px]">
            <span className="text-2xl text-[#C5A059] block mb-3">🎟</span>
            <h3 className="font-serif text-xl font-normal text-[#181716] mb-2">Cultural Access</h3>
            <p className="text-xs text-stone-500 font-light leading-relaxed">
              Frictionless QR digital ticketing for headline musical galas, traditional arts, and community celebrations.
            </p>
          </div>

          <div className="bg-white border border-[#E6E1D8] p-6 rounded-[2px]">
            <span className="text-2xl text-[#C5A059] block mb-3">🛍️</span>
            <h3 className="font-serif text-xl font-normal text-[#181716] mb-2">Curated Boutique</h3>
            <p className="text-xs text-stone-500 font-light leading-relaxed">
              Rare highland teas, handcrafted ceramics, and bespoke regional textiles delivered with insured nationwide care.
            </p>
          </div>
        </div>

        {/* Call to Experience */}
        <div className="bg-white border border-[#E6E1D8] p-8 sm:p-12 text-center rounded-[2px] shadow-sm">
          <span className="text-[10px] uppercase tracking-[0.24em] font-semibold text-[#A07840] block mb-2">
            The Tarahara Promise
          </span>
          <h3 className="font-serif text-2xl sm:text-3xl font-light text-[#181716] mb-4">
            Uncompromising integrity, honest rates, and 24/7 concierge support.
          </h3>
          <p className="text-stone-500 text-sm font-light max-w-lg mx-auto mb-8 leading-relaxed">
            Proudly conceived and built in Nepal for travelers, patrons, and culture enthusiasts worldwide.
          </p>
          <div className="flex justify-center gap-4">
            <Link href="/hotels" className="btn-resort-primary">
              Explore Accommodations →
            </Link>
            <Link href="/contact" className="btn-resort-outline">
              Contact Concierge
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
