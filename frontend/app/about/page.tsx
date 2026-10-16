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
            Inspired by the timeless editorial grace of international resort icons, Krazy Nepal unifies world-class accommodations, vibrant cultural festivals, and bespoke regional treasures.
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
              Krazy Nepal was created to answer a fundamental aspiration: that travelers seeking the supreme cultural spirit of Nepal should experience it with absolute refinement, transparency, and hospitality.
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
            The Krazy Nepal Promise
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

        {/* Direct Connect & Concierge Section */}
        <div className="bg-[#0E0F12] text-white p-8 sm:p-10 rounded-[2px] shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 border border-white/10">
          <div>
            <span className="text-[10px] uppercase tracking-[0.22em] font-semibold text-[#DFBF7A] block mb-1.5">
              Direct Inquiries &amp; Partnerships
            </span>
            <h3 className="font-serif text-2xl font-light text-white mb-2">
              Connect With Our Team
            </h3>
            <p className="text-white/60 text-xs sm:text-sm font-light leading-relaxed max-w-md">
              Have questions about celebration venue bookings, event ticketing, or brand collaborations? Reach out directly.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            <a
              href="tel:+9779817302575"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[2px] bg-white/10 hover:bg-white/15 text-white border border-white/20 text-xs tracking-wider font-medium transition-all"
            >
              <span>📞</span> +977 981-7302575
            </a>
            <a
              href="https://wa.me/9779817302575"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[2px] bg-emerald-600 hover:bg-emerald-500 text-white text-xs tracking-wider font-semibold transition-all shadow"
            >
              <span>💬</span> WhatsApp
            </a>
            <a
              href="mailto:krazynepal9@gmail.com"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[2px] bg-[#DFBF7A] hover:bg-[#c9a75d] text-[#181716] text-xs tracking-wider font-semibold transition-all shadow"
            >
              <span>✉️</span> krazynepal9@gmail.com
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
