import React, { useState } from 'react';
import { User, Mail, MessageSquare, Send, AlertCircle, Info } from 'lucide-react';

export default function ContactSection({ isVisible = true }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const validateContactForm = () => {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName || trimmedName.length < 2) {
      return 'Please enter your name (at least 2 characters).';
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      return 'Please enter a valid email address.';
    }
    if (!trimmedMessage || trimmedMessage.length < 10) {
      return 'Please enter a message of at least 10 characters.';
    }
    return '';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setNotice('');

    const validationError = validateContactForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setNotice(
      'Your details passed validation. The public Contact form is not connected to a backend delivery endpoint, so no message was sent.'
    );
  };

  return (
    <section
      id="contact-section"
      aria-label="Contact TrustVault"
      className="relative w-full min-h-[calc(100vh-14rem)] scroll-mt-16 bg-[#ece7dc]/45 backdrop-blur-[2px] border-t border-slate-200/80 flex flex-col justify-center py-14 sm:py-16 px-4 sm:px-6 lg:px-10"
    >
      <div
        className={`tv-reveal ${
          isVisible ? 'is-visible' : ''
        } w-full max-w-[760px] mx-auto flex flex-col gap-8`}
      >
        <div className="flex flex-col items-center text-center gap-2.5">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-[#17968B]/10 text-[#149184] border border-[#17968B]/20">
            Contact Us
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0B2240] tracking-tight">
            Get in Touch
          </h2>
          <p className="text-[15.5px] text-slate-600 max-w-[540px] leading-relaxed">
            Have questions about TrustVault security architecture or deployment? Send us a note below.
          </p>
        </div>

        <div className="tv-card-hover w-full bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-[0_12px_36px_rgba(11,34,64,0.08)]">
          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span className="min-w-0 flex-1">{error}</span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-[#8ACBC5] bg-[#EFF9F8] px-3.5 py-3 text-[13px] text-[#0B2240]"
            >
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#149184]" />
              <span className="min-w-0 flex-1">{notice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                <label
                  htmlFor="contact-name"
                  className="text-[13px] font-semibold text-[#0B2240]"
                >
                  Name
                </label>
                <div className="flex items-center w-full gap-2.5 px-3.5 bg-white border border-slate-200 rounded-lg focus-within:border-[#17968B] focus-within:ring-2 focus-within:ring-[#17968B]/20 transition-colors">
                  <User className="w-4 h-4 shrink-0 text-slate-400 pointer-events-none" />
                  <input
                    id="contact-name"
                    name="name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError('');
                      if (notice) setNotice('');
                    }}
                    placeholder="Your full name"
                    className="flex-1 min-w-0 py-2.5 text-[14px] text-[#0B2240] placeholder:text-slate-400 bg-transparent focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                <label
                  htmlFor="contact-email"
                  className="text-[13px] font-semibold text-[#0B2240]"
                >
                  Email
                </label>
                <div className="flex items-center w-full gap-2.5 px-3.5 bg-white border border-slate-200 rounded-lg focus-within:border-[#17968B] focus-within:ring-2 focus-within:ring-[#17968B]/20 transition-colors">
                  <Mail className="w-4 h-4 shrink-0 text-slate-400 pointer-events-none" />
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError('');
                      if (notice) setNotice('');
                    }}
                    placeholder="you@company.com"
                    className="flex-1 min-w-0 py-2.5 text-[14px] text-[#0B2240] placeholder:text-slate-400 bg-transparent focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="contact-message"
                className="text-[13px] font-semibold text-[#0B2240]"
              >
                Message
              </label>
              <div className="flex items-start w-full gap-2.5 px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg focus-within:border-[#17968B] focus-within:ring-2 focus-within:ring-[#17968B]/20 transition-colors">
                <MessageSquare className="w-4 h-4 shrink-0 mt-1 text-slate-400 pointer-events-none" />
                <textarea
                  id="contact-message"
                  name="message"
                  rows={4}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (error) setError('');
                    if (notice) setNotice('');
                  }}
                  placeholder="Tell us how we can help..."
                  className="flex-1 min-w-0 text-[14px] text-[#0B2240] placeholder:text-slate-400 bg-transparent focus:outline-none resize-y"
                />
              </div>
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="submit"
                className="group tv-btn-hover w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#17968B] hover:bg-[#127D73] text-white font-semibold text-[14.5px] py-2.5 px-6 rounded-lg shadow-[0_4px_12px_rgba(23,150,139,0.28)] cursor-pointer"
              >
                <span>Send Message</span>
                <Send className="w-4 h-4 shrink-0 tv-icon-hover" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}

