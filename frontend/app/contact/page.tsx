import Link from 'next/link';

export default function ContactPage() {
  return (
    <div className="pt-24 min-h-screen bg-[#FAF8F5]">
      {/* ── Editorial Header ─────────────────────────────────────────────── */}
      <div className="bg-[#0E0F12] pt-24 pb-16 sm:pb-20 px-6 sm:px-8 border-b border-white/10 relative overflow-hidden">
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.25em] uppercase text-[#DFBF7A] mb-3 block">
            Guest Inquiries &amp; Assistance
          </span>
          <h1 className="font-serif text-4xl sm:text-6xl font-light text-white leading-tight">
            The Concierge Desk
          </h1>
          <p className="text-white/60 text-sm sm:text-base font-light mt-3 max-w-xl mx-auto leading-relaxed">
            Whether arranging bespoke suite transfers, coordinating private festival access, or tracking an artisanal parcel, our team is at your command.
          </p>
        </div>
      </div>

      {/* ── Contact Channels Grid ───────────────────────────────────────── */}
      <div className="max-w-4xl mx-auto px-6 sm:px-8 py-16 sm:py-20 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Email Channel */}
          <div className="bg-white border border-[#E6E1D8] p-8 rounded-[2px] shadow-sm">
            <span className="text-[10px] uppercase tracking-[0.22em] font-semibold text-[#A07840] block mb-2">
              Written Correspondence
            </span>
            <h3 className="font-serif text-2xl font-light text-[#181716] mb-3">Electronic Mail</h3>
            <p className="text-xs text-stone-500 font-light mb-4">
              For general inquiries, reservation assistance, or corporate partnerships:
            </p>
            <a
              href="mailto:krazynepal9@gmail.com"
              className="font-serif text-lg text-[#8A1F2D] hover:underline"
            >
              krazynepal9@gmail.com
            </a>
          </div>

          {/* Telephone Channel */}
          <div className="bg-white border border-[#E6E1D8] p-8 rounded-[2px] shadow-sm">
            <span className="text-[10px] uppercase tracking-[0.22em] font-semibold text-[#A07840] block mb-2">
              Direct Telephone
            </span>
            <h3 className="font-serif text-2xl font-light text-[#181716] mb-3">Concierge Line &amp; WhatsApp</h3>
            <p className="text-xs text-stone-500 font-light mb-4">
              Direct line for urgent inquiries, ticket assistance, and reservation support:
            </p>
            <div className="space-y-2">
              <a
                href="tel:+9779817302575"
                className="font-serif text-xl text-[#181716] hover:text-[#8A1F2D] font-medium block transition-colors"
              >
                +977 981-7302575
              </a>
              <a
                href="https://wa.me/9779817302575"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-full border border-emerald-200 transition-colors"
              >
                <span>💬</span> Connect on WhatsApp (+977 981-7302575)
              </a>
            </div>
          </div>

          {/* Location Reception */}
          <div className="bg-white border border-[#E6E1D8] p-8 rounded-[2px] shadow-sm">
            <span className="text-[10px] uppercase tracking-[0.22em] font-semibold text-[#A07840] block mb-2">
              Headquarters Reception
            </span>
            <h3 className="font-serif text-2xl font-light text-[#181716] mb-3">Estate Address</h3>
            <p className="text-xs text-stone-500 font-light leading-relaxed">
              Krazy Nepal Platform Reception<br />
              Thamel, Kathmandu 44600, Nepal
            </p>
          </div>

          {/* Service Hours */}
          <div className="bg-white border border-[#E6E1D8] p-8 rounded-[2px] shadow-sm">
            <span className="text-[10px] uppercase tracking-[0.22em] font-semibold text-[#A07840] block mb-2">
              Availability
            </span>
            <h3 className="font-serif text-2xl font-light text-[#181716] mb-3">Concierge Desk Hours</h3>
            <p className="text-xs text-stone-500 font-light leading-relaxed">
              Sunday – Saturday: 9:00 AM – 6:00 PM (NPT)<br />
              Digital reservation support active 24/7
            </p>
          </div>
        </div>

        {/* Account dashboard note */}
        <div className="p-6 bg-[#FAF8F5] border border-[#E6E1D8] rounded-[2px] text-center text-xs text-stone-600 font-light">
          Manage and review confirmed suite bookings and digital passes anytime directly inside your{' '}
          <Link href="/account/bookings" className="text-[#8A1F2D] font-semibold hover:underline">
            Guest Account Dashboard →
          </Link>
        </div>
      </div>
    </div>
  );
}
