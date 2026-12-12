import { useState } from 'react';
import { Mail, Phone, MapPin, Clock, Send, Check } from 'lucide-react';
import { toast } from 'sonner';
import { useSEO } from '../../hooks/useSEO';
import { saveContactInquiry } from '../../lib/mockDatabase';
import { PublicHeader } from '../../components/PublicHeader';
import { PublicFooter } from '../../components/PublicFooter';

export default function Contact() {
  useSEO({
    title: 'Contact Us | Reward Mate Australia',
    description:
      'Get in touch with the Reward Mate affiliate support team. Submit inquiries regarding advertisers, publishers, API systems, or local partner support.',
    noIndex: false,
  });

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [inquiryType, setInquiryType] = useState('advertiser');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !email || !message) {
      toast.error('Please fill in all required fields.');
      return;
    }

    setSending(true);
    try {
      await saveContactInquiry({
        full_name: fullName,
        email: email,
        phone: phone || '',
        company: company || '',
        inquiry_type: inquiryType,
        message: message,
      });
      setFullName('');
      setEmail('');
      setPhone('');
      setCompany('');
      setInquiryType('advertiser');
      setMessage('');
      setIsSubmitted(true);
    } catch (err: any) {
      toast.error(err.message || 'Failed to send inquiry. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#181818] font-sans selection:bg-[#0052FF]/15 overflow-x-hidden flex flex-col">
      <PublicHeader activePath="contact" />

      <main className="flex-1 pb-16">
        {/* Hero Card */}
        <section className="pt-9">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-[9px] bg-white rm-hero-shadow p-8 sm:p-12 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0052FF]/20 bg-[#0052FF]/[0.06] px-3 py-1 text-xs font-semibold text-[#0052FF] mb-4">
                Local Australian Support
              </span>
              <h1 className="text-[30px] sm:text-[42px] leading-[1.2] sm:leading-[50px] font-extrabold tracking-tight text-[#020202]">
                Contact Our{' '}
                <span className="bg-gradient-to-r from-[#0052FF] via-[#2563EB] to-[#38BDF8] bg-clip-text text-transparent">
                  Team
                </span>
              </h1>
              <p className="mt-3 text-[15px] leading-[24px] tracking-[0.2px] text-[#3F3F3F] max-w-2xl mx-auto">
                Have questions about integrations, CPA structures, or publisher onboarding?
                We&apos;re here to help.
              </p>
            </div>
          </div>
        </section>

        {/* Contact Info & Inquiry Form */}
        <section className="pt-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Info Card */}
            <div className="lg:col-span-5 rounded-[9px] bg-white rm-card-shadow p-6 sm:p-8 space-y-6">
              <div>
                <h2 className="text-[22px] font-bold text-[#020202]">Get in touch</h2>
                <p className="text-[15px] leading-[24px] text-[#3F3F3F] mt-1.5">
                  Whether you&apos;re an advertiser looking to launch, a publisher seeking high-CPA
                  offers, or need technical support, our Queensland team is ready to assist.
                </p>
              </div>

              <div className="space-y-5 pt-2">
                <div className="flex items-start gap-3.5">
                  <div className="h-10 w-10 rounded-[10px] bg-[#0052FF]/[0.08] flex items-center justify-center text-[#0052FF] shrink-0 mt-0.5">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-[#020202]">
                      Headquarters &amp; Corporate Details
                    </h3>
                    <p className="text-sm text-[#3F3F3F] mt-0.5 leading-relaxed">
                      Noosaville QLD
                      <br />
                      REWARD MATE PTY LTD
                      <br />
                      ACN: 700 041 676
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="h-10 w-10 rounded-[10px] bg-[#0052FF]/[0.08] flex items-center justify-center text-[#0052FF] shrink-0 mt-0.5">
                    <Mail className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-[#020202]">Email Inquiries</h3>
                    <p className="text-sm mt-0.5">
                      <a
                        href="mailto:support@rewardmate.com.au"
                        className="text-[#0052FF] hover:underline font-medium"
                      >
                        support@rewardmate.com.au
                      </a>
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="h-10 w-10 rounded-[10px] bg-[#0052FF]/[0.08] flex items-center justify-center text-[#0052FF] shrink-0 mt-0.5">
                    <Phone className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-[#020202]">Direct Support</h3>
                    <p className="text-sm text-[#3F3F3F] mt-0.5">5450 2766</p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="h-10 w-10 rounded-[10px] bg-[#0052FF]/[0.08] flex items-center justify-center text-[#0052FF] shrink-0 mt-0.5">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-[#020202]">Operating Hours</h3>
                    <p className="text-sm text-[#3F3F3F] mt-0.5 leading-relaxed">
                      Monday &ndash; Friday, 9:00 AM &ndash; 5:00 PM AEST
                      <br />
                      Excluding QLD public holidays.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Inquiry Form Card */}
            <div className="lg:col-span-7 rounded-[9px] bg-white rm-card-shadow p-6 sm:p-10 min-h-[480px] flex flex-col justify-center">
              {isSubmitted ? (
                <div className="text-center space-y-5 py-8">
                  <div className="h-16 w-16 bg-[#10B981]/10 rounded-full flex items-center justify-center text-[#10B981] mx-auto border border-[#10B981]/25">
                    <Check className="h-8 w-8" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-[22px] font-bold text-[#020202]">
                      Inquiry Sent Successfully
                    </h3>
                    <p className="text-sm text-[#3F3F3F] max-w-md mx-auto leading-relaxed">
                      Thank you for reaching out to Reward Mate. Our partnerships team has received
                      your message and will respond within 24 business hours.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSubmitted(false)}
                    className="rm-btn-outline px-6 py-2.5 text-sm"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <>
                  <h2 className="text-[22px] font-bold text-[#020202] mb-6">
                    Send an online inquiry
                  </h2>

                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[#3F3F3F]">Full Name *</label>
                        <input
                          type="text"
                          placeholder="Jane Smith"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-[10px] h-12 px-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[#3F3F3F]">
                          Business Email *
                        </label>
                        <input
                          type="email"
                          placeholder="jane@company.com.au"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-[10px] h-12 px-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[#3F3F3F]">Phone Number</label>
                        <input
                          type="tel"
                          placeholder="0400 000 000"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-[10px] h-12 px-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[#3F3F3F]">Company Name</label>
                        <input
                          type="text"
                          placeholder="Your Brand Pty Ltd"
                          value={company}
                          onChange={(e) => setCompany(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-[10px] h-12 px-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#3F3F3F]">Inquiry Type *</label>
                      <select
                        value={inquiryType}
                        onChange={(e) => setInquiryType(e.target.value)}
                        className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-[10px] h-12 px-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                      >
                        <option value="advertiser">Advertiser / Brand onboarding query</option>
                        <option value="publisher">Publisher / Affiliate partnership inquiry</option>
                        <option value="technical">API &amp; Tracking setup support</option>
                        <option value="billing">Wallet deposits &amp; billing support</option>
                        <option value="other">Other general inquiry</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#3F3F3F]">
                        Message details *
                      </label>
                      <textarea
                        placeholder="Tell us how we can help..."
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        rows={5}
                        className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-[10px] p-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all resize-none"
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={sending}
                      className="w-full rm-btn-primary h-12 text-[15px] gap-2 disabled:opacity-50 mt-2"
                    >
                      {sending ? (
                        <div className="h-5 w-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      ) : (
                        <>
                          <Send className="h-4 w-4" />
                          <span>Send Inquiry</span>
                        </>
                      )}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
