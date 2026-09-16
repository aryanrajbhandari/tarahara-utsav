import Link from 'next/link';

export default function ContactPage() {
  return (
    <main className="pt-[60px] min-h-screen bg-stone-50">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <p className="text-[11px] font-semibold uppercase tracking-[2px] text-amber-600 mb-3">Contact</p>
        <h1 className="font-serif text-4xl font-light text-stone-900 mb-8">Get in touch</h1>
        <div className="space-y-5 text-stone-600 leading-relaxed">
          <p>
            Questions about a booking, an order, or an event? Our team is happy to help. Reach us through any
            of the channels below.
          </p>
          <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 mb-1">Email</p>
              <a href="mailto:support@taraharautsav.com" className="text-amber-600 hover:underline">
                support@taraharautsav.com
              </a>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 mb-1">Phone / WhatsApp</p>
              <p>+977-1-400-0000</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 mb-1">Address</p>
              <p>Thamel, Kathmandu 44600, Nepal</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 mb-1">Hours</p>
              <p>Sunday – Saturday, 9:00 AM – 6:00 PM (NPT)</p>
            </div>
          </div>
          <p className="text-sm text-stone-500">
            For booking-related issues, you can also manage everything from your{' '}
            <Link href="/account/bookings" className="text-amber-600 hover:underline">account dashboard</Link>.
          </p>
        </div>
      </div>
    </main>
  );
}
