'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';

interface WhatsAppFloatingWidgetProps {
  phoneNumber?: string;
  displayPhone?: string;
  email?: string;
}

const PRESET_TOPICS = [
  { id: 'venue', label: '🏰 Venue / Party Palace', message: 'Namaste! I would like to inquire about booking a party palace / banquet hall.' },
  { id: 'tickets', label: '🎟️ Festival & Tickets', message: 'Namaste! I need assistance with festival tickets and event passes.' },
  { id: 'partner', label: '🤝 Host / Partner With Us', message: 'Namaste! I am a venue owner or organizer interested in listing on Krazy Nepal.' },
  { id: 'boutique', label: '🛍️ Artisan Boutique', message: 'Namaste! I have a question about artisanal products in your boutique.' },
  { id: 'general', label: '💬 General Inquiry', message: 'Namaste Krazy Nepal team! I have a quick question.' },
];

export default function WhatsAppFloatingWidget({
  phoneNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '9779817302575',
  displayPhone = '+977 981-7302575',
  email = 'krazynepal9@gmail.com',
}: WhatsAppFloatingWidgetProps) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('');
  const [hasInteracted, setHasInteracted] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  // Clean phone number (digits only)
  const cleanPhone = useMemo(() => phoneNumber.replace(/\D/g, ''), [phoneNumber]);

  // Context-aware default message on route change
  useEffect(() => {
    if (!pathname) return;

    if (pathname.startsWith('/hotels')) {
      setSelectedTopicId('venue');
      setMessage('Namaste! I am currently viewing venues on Krazy Nepal and would like booking assistance.');
    } else if (pathname.startsWith('/events')) {
      setSelectedTopicId('tickets');
      setMessage('Namaste! I am looking at upcoming festivals/events and have questions regarding passes.');
    } else if (pathname.startsWith('/shop')) {
      setSelectedTopicId('boutique');
      setMessage('Namaste! I am browsing the Artisan Boutique and would like to ask about an item.');
    } else if (pathname.startsWith('/contact')) {
      setSelectedTopicId('partner');
      setMessage('Namaste! I would like to get in touch with the Krazy Nepal concierge desk.');
    } else {
      setSelectedTopicId('general');
      setMessage('Namaste Krazy Nepal! I have a question.');
    }
  }, [pathname]);

  // Gentle tooltip display for discovery (first 7 seconds)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!hasInteracted && !isOpen) {
        setShowTooltip(true);
      }
    }, 2500);

    const hideTimer = setTimeout(() => {
      setShowTooltip(false);
    }, 9000);

    return () => {
      clearTimeout(timer);
      clearTimeout(hideTimer);
    };
  }, [hasInteracted, isOpen]);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (cardRef.current && !cardRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Exclude admin pages completely
  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const handleSelectTopic = (topic: typeof PRESET_TOPICS[0]) => {
    setSelectedTopicId(topic.id);
    setMessage(topic.message);
  };

  const handleLaunchWhatsApp = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const finalMsg = message.trim() || 'Namaste Krazy Nepal! I have an inquiry.';
    const encoded = encodeURIComponent(finalMsg);
    const url = `https://wa.me/${cleanPhone}?text=${encoded}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    setIsOpen(false);
  };

  const toggleOpen = () => {
    setIsOpen((prev) => !prev);
    setHasInteracted(true);
    setShowTooltip(false);
  };

  return (
    <div
      ref={cardRef}
      className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end select-none font-sans"
    >
      {/* ── EXPANDED CONCIERGE CHAT POPUP ── */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="mb-3 w-[calc(100vw-2.5rem)] sm:w-[380px] bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[85vh]"
          >
            {/* Header */}
            <div className="bg-[#0E0F12] text-white p-4 sm:p-5 relative border-b border-white/10">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Image
                      src="/images/logo.png"
                      alt="Krazy Nepal"
                      width={40}
                      height={40}
                      className="w-10 h-10 rounded-xl object-contain bg-white/10 p-0.5 border border-white/20 shadow-sm"
                    />
                    {/* Live Online Ping */}
                    <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-[#0E0F12] rounded-full"></span>
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-serif text-sm tracking-wide text-white font-medium">
                        Krazy Nepal Concierge
                      </h4>
                      <span className="text-[10px] bg-[#C5A059]/20 text-[#DFBF7A] border border-[#C5A059]/40 px-1.5 py-0.2 rounded-full font-sans uppercase font-bold tracking-wider">
                        Official
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-400 font-light flex items-center gap-1 mt-0.5">
                      <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                      Online · Replies typically in minutes
                    </p>
                  </div>
                </div>

                {/* Close Button */}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition-colors text-sm"
                  aria-label="Close chat popup"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Chat Body */}
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto max-h-[55vh] bg-[#FAF8F5]/60">
              {/* Automated Greeting Bubble */}
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-full bg-[#0E0F12] text-[#DFBF7A] flex items-center justify-center text-xs font-serif shrink-0 border border-white/10">
                  KN
                </div>
                <div className="bg-white rounded-2xl rounded-tl-none p-3.5 shadow-sm border border-stone-200/80 text-xs text-stone-800 leading-relaxed space-y-1">
                  <p className="font-medium text-stone-900">
                    Namaste! 🙏 Welcome to Krazy Nepal.
                  </p>
                  <p className="text-stone-600 font-light">
                    How can our concierge desk help you today? Choose a quick topic or type your message below to chat directly with us on WhatsApp.
                  </p>
                </div>
              </div>

              {/* Quick Topic Chips */}
              <div>
                <p className="text-[10px] uppercase tracking-wider font-semibold text-stone-500 mb-2">
                  Frequently Asked Topics
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_TOPICS.map((topic) => {
                    const isSelected = selectedTopicId === topic.id;
                    return (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() => handleSelectTopic(topic)}
                        className={`text-[11px] px-2.5 py-1.5 rounded-lg border transition-all text-left ${
                          isSelected
                            ? 'bg-[#0E0F12] text-[#DFBF7A] border-[#0E0F12] font-medium shadow-xs'
                            : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400 hover:bg-stone-50'
                        }`}
                      >
                        {topic.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Message Composer */}
              <form onSubmit={handleLaunchWhatsApp} className="space-y-3 pt-1">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-500 mb-1">
                    Your Message
                  </label>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Type what you need assistance with..."
                    className="w-full text-xs p-3 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-[#25D366]/40 focus:border-[#25D366] bg-white resize-none text-stone-800 placeholder-stone-400 shadow-inner"
                  />
                </div>

                {/* WhatsApp Action Button */}
                <button
                  type="submit"
                  className="w-full bg-[#25D366] hover:bg-[#20bd5a] text-white py-3 px-4 rounded-xl font-medium text-xs flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all active:scale-[0.99]"
                >
                  {/* WhatsApp SVG Icon */}
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
                  </svg>
                  <span>Chat on WhatsApp</span>
                </button>
              </form>
            </div>

            {/* Alternate Channels Footer */}
            <div className="bg-stone-100 px-4 py-3 border-t border-stone-200/80 flex items-center justify-between text-[11px] text-stone-600">
              <span className="font-light">Other instant lines:</span>
              <div className="flex items-center gap-3">
                <a
                  href={`tel:${phoneNumber}`}
                  className="font-medium text-stone-800 hover:text-[#8A1F2D] flex items-center gap-1 transition-colors"
                  title="Direct Phone Call"
                >
                  <span>📞</span> Call
                </a>
                <span className="text-stone-300">|</span>
                <a
                  href={`mailto:${email}`}
                  className="font-medium text-stone-800 hover:text-[#8A1F2D] flex items-center gap-1 transition-colors"
                  title="Official Email"
                >
                  <span>✉️</span> Email
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── TOOLTIP HINT ── */}
      <AnimatePresence>
        {showTooltip && !isOpen && (
          <motion.div
            initial={{ opacity: 0, x: 10, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 10, scale: 0.9 }}
            className="mb-2 hidden sm:flex items-center gap-2 bg-[#0E0F12] text-white text-xs py-2 px-3.5 rounded-full shadow-lg border border-white/10 pointer-events-none"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="font-light">Chat with Krazy Nepal Concierge</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── MAIN FLOATING BUTTON ── */}
      <motion.button
        type="button"
        onClick={toggleOpen}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        className={`group relative flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-full shadow-2xl transition-all duration-300 ${
          isOpen
            ? 'bg-[#0E0F12] text-[#DFBF7A] border-2 border-[#C5A059]'
            : 'bg-[#25D366] text-white hover:bg-[#20bd5a] border-2 border-white/40'
        }`}
        aria-label={isOpen ? 'Close support chat' : 'Open WhatsApp support chat'}
      >
        {/* Pulsing ring animation when closed */}
        {!isOpen && (
          <span className="absolute -inset-1 rounded-full bg-[#25D366] opacity-35 animate-ping pointer-events-none"></span>
        )}

        {/* Dynamic Icon: Close (X) when opened, WhatsApp SVG when closed */}
        {isOpen ? (
          <svg
            className="w-6 h-6 stroke-current transition-transform duration-200"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        ) : (
          <svg className="w-7 h-7 sm:w-8 sm:h-8 fill-current drop-shadow-md" viewBox="0 0 24 24">
            <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
          </svg>
        )}

        {/* Small Notification Indicator dot */}
        {!isOpen && (
          <span className="absolute top-0 right-0 w-3.5 h-3.5 bg-red-600 border-2 border-white rounded-full"></span>
        )}
      </motion.button>
    </div>
  );
}
