import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  BookOpen,
  Building2,
  ExternalLink,
  MessageCircleQuestion,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import API, { getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import PageContainer from '../components/ui/PageContainer';
import AlertBanner from '../components/ui/AlertBanner';
import StatusBadge from '../components/ui/StatusBadge';

function HealthAssistant() {
  const { lang } = useLanguage();
  const isBn = lang === 'bn';

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    API.get('/api/assistant/suggestions')
      .then((res) => setSuggestions(res.data?.suggestions || []))
      .catch(() => setSuggestions([]));
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages, loading]);

  const askQuestion = async (textToAsk) => {
    const cleaned = (textToAsk ?? query).trim();
    if (!cleaned || loading) return;

    setError('');
    setQuery('');
    const userMsg = { id: Date.now(), role: 'user', text: cleaned };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await API.post('/api/assistant/ask', {
        query: cleaned,
        lang,
        limit: 3,
      });
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, role: 'assistant', payload: res.data },
      ]);
    } catch (err) {
      setError(getApiError(err, isBn ? 'উত্তর আনা যায়নি। আবার চেষ্টা করুন।' : 'Could not fetch grounded answer. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    askQuestion(query);
  };

  return (
    <PageContainer className="py-6 sm:py-8 space-y-6">
      {/* Lightweight CareNexa Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#F0FDFA] via-[#FFFFFF] to-[#EFF6FF] border border-[#CDE7E2] p-5 sm:p-7 space-y-3 shadow-clinical-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E6F6F4] border border-[#B2E5DD] text-[#0F766E] text-xs font-bold">
            <MessageCircleQuestion className="w-4 h-4" aria-hidden="true" />
            <span>
              {isBn
                ? 'CareNexa AI · যাচাইকৃত বাংলা স্বাস্থ্য সহায়ক'
                : 'CareNexa AI · Grounded Bengali & English Health Assistant'}
            </span>
          </span>
          <StatusBadge
            tone="info"
            size="sm"
            label={isBn ? '৩৯টি অভ্যন্তরীণ নিবন্ধ · বাহ্যিক AI নেই' : '39 Internal Articles · Zero External AI'}
          />
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43] tracking-tight">
          {isBn
            ? 'সহজ বাংলায় স্বাস্থ্য প্রশ্ন করুন — প্রতিটি উত্তরের উৎসসহ'
            : 'Ask Health Education Questions — Strictly Grounded with Source Citations'}
        </h1>
        <p className="text-sm sm:text-base text-[#334E68] max-w-3xl leading-relaxed">
          {isBn
            ? 'এই সহায়কটি কেবল CareNexa AI-এর ৩৯টি যাচাইকৃত অভ্যন্তরীণ নিবন্ধ ও গভর্ন্যান্স নথি থেকেই উত্তর দেয়। কোনো ব্যক্তিগত তথ্য বাহ্যিক AI সার্ভারে পাঠানো হয় না এবং তথ্য না থাকলে মনগড়া উত্তর তৈরি করা হয় না।'
            : 'Answers come strictly from CareNexa AI’s 39 verified internal articles and governance notes via deterministic retrieval. Zero data is sent to external LLMs, and unsupported queries fail closed without fabricating medical facts.'}
        </p>
      </div>

      <AlertBanner tone="warning">
        <div className="flex items-start gap-2 text-xs sm:text-sm leading-relaxed">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {isBn
              ? 'শিক্ষামূলক সহায়তা মাত্র — এটি কোনো রোগ নির্ণয় করে না বা ওষুধের নাম/মাত্রা বলে না। বুকে ব্যথা, শ্বাসকষ্ট বা স্ট্রোকের লক্ষণ থাকলে সাথে সাথে হাসপাতালে যান বা ৯৯৯-এ কল করুন।'
              : 'Educational support only — never diagnoses conditions or prescribes medicines/dosages. For chest pain, breathing difficulty, or stroke signs, go straight to a hospital or call 999.'}
          </span>
        </div>
      </AlertBanner>

      {/* Starter Prompt Chips */}
      {suggestions.length > 0 && (
        <section className="space-y-2.5">
          <p className="text-xs font-extrabold text-[#0F766E] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>{isBn ? 'এক ক্লিকে সাধারণ প্রশ্ন জিজ্ঞাসা করুন:' : 'Try a quick grounded question:'}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((item, idx) => {
              const label = isBn ? item.bn : item.en;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => askQuestion(label)}
                  disabled={loading}
                  className="text-left px-3.5 py-2 rounded-xl bg-white hover:bg-[#F0FDFA] border border-[#CDE7E2] text-xs font-semibold text-[#102A43] hover:text-[#0F766E] transition cursor-pointer disabled:opacity-50"
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Conversation Thread */}
      <div className="bg-white rounded-3xl border border-[#DCE7E5] shadow-clinical-xs overflow-hidden flex flex-col">
        {messages.length > 0 && (
          <div className="px-4 sm:px-6 py-2.5 bg-white border-b border-[#E2ECEA] flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#486581]">
              {isBn ? 'কথোপকথন (যাচাইকৃত উৎসভিত্তিক)' : 'Grounded Conversation'}
            </span>
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setError('');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[#486581] hover:text-[#0F766E] hover:bg-[#F0FDFA] font-semibold transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isBn ? 'নতুন করে শুরু করুন' : 'Clear chat'}</span>
            </button>
          </div>
        )}
        <div className="p-4 sm:p-6 space-y-4 min-h-[260px] max-h-[540px] overflow-y-auto bg-[#F8FBFA]">
          {messages.length === 0 ? (
            <div className="py-10 text-center space-y-2 max-w-md mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-[#E6F6F4] text-[#0F766E] flex items-center justify-center mx-auto">
                <BookOpen className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-[#102A43]">
                {isBn ? 'বাংলায় বা ইংরেজিতে আপনার স্বাস্থ্য প্রশ্ন লিখুন' : 'Type a health literacy question in Bengali or English'}
              </p>
              <p className="text-xs text-[#486581]">
                {isBn
                  ? 'যেমন: "বাসায় রক্তচাপ মাপার নিয়ম", "খালি পেটে সুগার টেস্টের প্রস্তুতি", বা "DiaBD স্কোর ৫১-এর মানে কী?"'
                  : 'For example: "How to measure blood pressure at home?", "Fasting glucose lab prep", or "What does the DiaBD 0.51 cutoff mean?"'}
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-xl rounded-2xl rounded-tr-sm bg-[#0F766E] text-white px-4 py-2.5 text-sm font-medium shadow-2xs">
                      {msg.text}
                    </div>
                  </div>
                );
              }

              const p = msg.payload || {};
              const isEmergency = p.safety_flag === 'emergency_red_flag';
              const isRefusal = p.safety_flag === 'clinical_boundary_refusal';

              return (
                <div key={msg.id} className="flex justify-start">
                  <div
                    className={`max-w-3xl w-full rounded-2xl rounded-tl-sm border p-4 space-y-3 shadow-2xs ${
                      isEmergency
                        ? 'bg-rose-50 border-rose-300 text-rose-950'
                        : isRefusal
                        ? 'bg-amber-50 border-amber-300 text-amber-950'
                        : 'bg-white border-[#DCE7E5] text-[#102A43]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
                        {isEmergency ? (
                          <>
                            <AlertOctagon className="w-4 h-4 text-rose-600" aria-hidden="true" />
                            <span className="text-rose-700">{isBn ? 'জরুরি সতর্কতা (Emergency)' : 'Emergency Red-Flag Alert'}</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                            <span className="text-[#0F766E]">CareNexa AI</span>
                          </>
                        )}
                      </span>
                      <span className="text-[10px] font-mono text-[#64748B]">
                        {p.supported
                          ? isBn ? `${(p.citations || []).length}টি যাচাইকৃত উৎস` : `${(p.citations || []).length} verified source(s)`
                          : isBn ? 'উৎস পাওয়া যায়নি (Fail-Closed)' : 'No verified source (Fail-Closed)'}
                      </span>
                    </div>

                    <p className="text-sm leading-relaxed whitespace-pre-line">{p.answer}</p>

                    {p.bullet_points?.length > 0 && (
                      <ul className="space-y-1.5 text-xs sm:text-sm leading-relaxed list-disc pl-5">
                        {p.bullet_points.map((bp, i) => (
                          <li key={i}>{bp}</li>
                        ))}
                      </ul>
                    )}

                    {isEmergency && (
                      <div className="pt-1 flex flex-wrap gap-2">
                        <Link
                          to="/hospitals"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold"
                        >
                          <Building2 className="w-4 h-4" aria-hidden="true" />
                          <span>{isBn ? 'নিকটস্থ হাসপাতালের হটলাইন দেখুন' : 'Open Bangladesh Hospital Hotlines'}</span>
                        </Link>
                      </div>
                    )}

                    {/* Verified Source Citations */}
                    {p.citations?.length > 0 && (
                      <div className="pt-2 border-t border-black/10 space-y-2">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#486581]">
                          {isBn ? 'তথ্যসূত্র (Verified Internal References)' : 'Verified Internal References'}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {p.citations.map((c) => (
                            <Link
                              key={c.id}
                              to={c.route || '/knowledge'}
                              className="rounded-xl bg-[#F8FBFA] hover:bg-[#F0FDFA] border border-[#DCE7E5] hover:border-[#0D9488] p-2.5 flex items-start justify-between gap-2 transition"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#102A43] truncate">
                                  [{c.ref}] {c.title}
                                </p>
                                <p className="text-[10px] text-[#64748B] truncate mt-0.5">
                                  {c.source} · {c.last_reviewed}
                                </p>
                              </div>
                              <ExternalLink className="w-3.5 h-3.5 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          {loading && (
            <div className="text-xs font-semibold text-[#0F766E] animate-pulse" role="status">
              {isBn ? 'অভ্যন্তরীণ নিবন্ধ থেকে যাচাইকৃত উত্তর খোঁজা হচ্ছে...' : 'Searching verified internal articles...'}
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {error && (
          <div role="alert" className="px-4 py-2 bg-rose-50 border-t border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="p-3 sm:p-4 bg-white border-t border-[#DCE7E5] flex items-center gap-2">
          <label htmlFor="assistant-query" className="sr-only">
            {isBn ? 'স্বাস্থ্য প্রশ্ন লিখুন' : 'Enter a health education question'}
          </label>
          <input
            id="assistant-query"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isBn
                ? 'আপনার প্রশ্ন বাংলায় বা ইংরেজিতে লিখুন... (যেমন: রক্তচাপ মাপার নিয়ম)'
                : 'Ask in Bengali or English... (e.g. How to prepare for a fasting glucose test?)'
            }
            className="flex-1 px-4 py-2.5 rounded-xl border border-[#CBD5E1] focus:outline-none focus:ring-2 focus:ring-[#0D9488] text-sm text-[#102A43]"
          />
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-bold disabled:opacity-50 cursor-pointer shrink-0 transition"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">{isBn ? 'জিজ্ঞাসা করুন' : 'Ask'}</span>
          </button>
        </form>
      </div>
    </PageContainer>
  );
}

export default HealthAssistant;
