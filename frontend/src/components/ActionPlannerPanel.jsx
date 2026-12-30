import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  ClipboardList,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import API, { getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import ClinicalCard from './ui/ClinicalCard';
import StatusBadge from './ui/StatusBadge';
import AlertBanner from './ui/AlertBanner';
import MedicalButton from './ui/MedicalButton';
import EmptyState from './ui/EmptyState';

const CATEGORY_LABELS = {
  clinician_prep: { en: 'Doctor Visit Prep', bn: 'ডাক্তার দেখানোর প্রস্তুতি', tone: 'info' },
  measurement: { en: 'Home Measurement', bn: 'ঘরে পরিমাপ', tone: 'teal' },
  lifestyle_education: { en: 'Lifestyle Education', bn: 'জীবনযাত্রা শিক্ষা', tone: 'low' },
  warning_signs: { en: 'Safety & Warning Signs', bn: 'সতর্কতা ও জরুরি লক্ষণ', tone: 'moderate' },
};

function ActionPlannerPanel({ screeningId = null, previewPayload = null, compact = false, onPlanChanged }) {
  const { lang } = useLanguage();
  const isBn = lang === 'bn';

  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [error, setError] = useState('');
  const [showRules, setShowRules] = useState(false);

  const isPreviewMode = Boolean(previewPayload);

  const loadCurrentPlan = async () => {
    setLoading(true);
    setError('');
    try {
      if (isPreviewMode) {
        const res = await API.post('/api/action-plans/preview', { ...previewPayload, lang });
        setPlan(res.data);
      } else {
        const res = await API.get('/api/patient/action-plans/current', { params: { lang } });
        setPlan(res.data?.plan || null);
      }
    } catch (err) {
      setError(getApiError(err, isBn ? 'অ্যাকশন প্ল্যান লোড করা যায়নি।' : 'Could not load action plan.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCurrentPlan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, screeningId, isPreviewMode ? JSON.stringify(previewPayload) : '']);

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    try {
      const res = await API.post('/api/patient/action-plans/generate', {
        screening_id: screeningId || undefined,
        lang,
      });
      setPlan(res.data);
      if (onPlanChanged) onPlanChanged(res.data);
    } catch (err) {
      setError(getApiError(err, isBn ? 'অ্যাকশন প্ল্যান তৈরি করা যায়নি।' : 'Could not generate action plan.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleItem = async (item) => {
    if (isPreviewMode) return;
    setTogglingId(item.id);
    setError('');
    try {
      const res = await API.patch(
        `/api/patient/action-plans/items/${item.id}`,
        { is_completed: !item.is_completed },
        { params: { lang } }
      );
      if (res.data?.plan) {
        setPlan(res.data.plan);
        if (onPlanChanged) onPlanChanged(res.data.plan);
      }
    } catch (err) {
      setError(getApiError(err, isBn ? 'অবস্থা আপডেট করা যায়নি।' : 'Could not update checklist item.'));
    } finally {
      setTogglingId(null);
    }
  };

  const progress = plan?.progress || { completed: 0, total: plan?.items?.length || 0, percent: 0 };

  return (
    <ClinicalCard
      accent="teal"
      title={isBn ? 'স্মার্ট স্বাস্থ্য অ্যাকশন প্ল্যানার (শিক্ষামূলক)' : 'Smart Health Action Planner (Educational)'}
      subtitle={
        isBn
          ? 'নির্দিষ্ট ও স্বচ্ছ নিয়মভিত্তিক প্রস্তুতি তালিকা — কোনো প্রেসক্রিপশন বা রোগ নির্ণয় নয়'
          : 'Deterministic preparation checklist from permitted screening data — never a prescription or diagnosis'
      }
      icon={ClipboardList}
      headerAction={
        !isPreviewMode && (
          <MedicalButton
            variant="secondary"
            size="sm"
            loading={generating}
            onClick={handleGenerate}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            {plan
              ? isBn ? 'সর্বশেষ ফলে আপডেট করুন' : 'Regenerate from Latest'
              : isBn ? 'অ্যাকশন প্ল্যান তৈরি করুন' : 'Generate Action Plan'}
          </MedicalButton>
        )
      }
    >
      <div className="space-y-4">
        <AlertBanner tone="warning">
          <div className="flex items-start gap-2 text-xs leading-relaxed">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {plan?.disclaimer ||
                (isBn
                  ? 'এটি শুধুমাত্র শিক্ষামূলক প্রস্তুতি তালিকা — চিকিৎসকের পরামর্শ, রোগ নির্ণয় বা প্রেসক্রিপশন নয়। নিজে কোনো ওষুধ পরিবর্তন করবেন না।'
                  : 'Educational preparation checklist only — NOT medical advice, NOT a diagnosis, and NOT a prescription. Never self-adjust medicines.')}
            </span>
          </div>
        </AlertBanner>

        {error && (
          <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-2.5 animate-pulse" aria-busy="true">
            <div className="h-4 bg-slate-200 rounded w-2/3" />
            <div className="h-16 bg-slate-100 rounded-xl" />
            <div className="h-16 bg-slate-100 rounded-xl" />
          </div>
        ) : !plan ? (
          <EmptyState
            icon={ClipboardList}
            title={isBn ? 'এখনো কোনো অ্যাকশন প্ল্যান তৈরি হয়নি' : 'No Action Plan Generated Yet'}
            description={
              isBn
                ? 'আপনার সর্বশেষ বাংলাদেশ স্ক্রিনিং বা সাধারণ প্রতিরোধমূলক প্রস্তুতির জন্য একটি শিক্ষামূলক চেকলিস্ট তৈরি করুন।'
                : 'Generate a deterministic educational checklist from your latest Bangladesh screening or general visit preparation.'
            }
            actionLabel={isBn ? 'এখনই প্ল্যান তৈরি করুন' : 'Generate Plan Now'}
            onAction={handleGenerate}
          />
        ) : (
          <div className="space-y-4">
            {/* Risk Context & Progress Bar */}
            <div className="rounded-2xl bg-[#F8FBFA] border border-[#DCE7E5] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    tone="info"
                    size="sm"
                    label={
                      plan.pathway === 'diabd'
                        ? isBn ? 'DiaBD ভিত্তিক' : 'Based on DiaBD'
                        : plan.pathway === 'who_chart'
                        ? isBn ? 'WHO হৃদঝুঁকি ছক' : 'Based on WHO Chart'
                        : isBn ? 'সাধারণ প্রস্তুতি' : 'General Preparation'
                    }
                  />
                  <span className="text-[11px] font-mono text-[#486581]">
                    {plan.rule_version}
                  </span>
                  {isPreviewMode && (
                    <StatusBadge tone="moderate" size="sm" label={isBn ? 'গেস্ট প্রিভিউ (সংরক্ষিত নয়)' : 'Guest Preview (Unsaved)'} />
                  )}
                </div>

                {!isPreviewMode && (
                  <span className="text-xs font-extrabold text-[#0F766E] tabular-nums">
                    {isBn
                      ? `সম্পন্ন: ${progress.completed}/${progress.total} (${progress.percent}%)`
                      : `Completed: ${progress.completed}/${progress.total} (${progress.percent}%)`}
                  </span>
                )}
              </div>

              <p className="text-xs sm:text-sm text-[#334E68] leading-relaxed">
                {plan.risk_summary}
              </p>

              {!isPreviewMode && (
                <div className="h-2 rounded-full bg-[#DCE7E5] overflow-hidden" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}>
                  <div
                    className="h-full rounded-full bg-[#0D9488] transition-all duration-300"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setShowRules((v) => !v)}
                  className="text-[11px] font-bold text-[#0F766E] hover:underline cursor-pointer"
                >
                  {showRules
                    ? isBn ? 'নিয়মের ব্যাখ্যা লুকান' : 'Hide deterministic rule explanations'
                    : isBn ? 'কেন প্রতিটি ধাপ দেখানো হয়েছে তা দেখুন' : 'Inspect why each rule was triggered'}
                </button>
              </div>
            </div>

            {/* Checklist Items */}
            <ul className="space-y-2.5">
              {(compact ? (plan.items || []).slice(0, 4) : plan.items || []).map((item, idx) => {
                const cat = CATEGORY_LABELS[item.category] || { en: item.category, bn: item.category, tone: 'info' };
                const checked = Boolean(item.is_completed);
                return (
                  <li
                    key={item.id || idx}
                    className={`rounded-2xl border p-3.5 sm:p-4 transition ${
                      checked
                        ? 'bg-[#F0FDFA]/70 border-[#99E2D8]'
                        : item.priority === 'high'
                        ? 'bg-white border-amber-200'
                        : 'bg-white border-[#DCE7E5]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {!isPreviewMode ? (
                        <button
                          type="button"
                          disabled={togglingId === item.id}
                          onClick={() => handleToggleItem(item)}
                          aria-label={checked ? (isBn ? 'অসম্পূর্ণ চিহ্নিত করুন' : 'Mark incomplete') : (isBn ? 'সম্পন্ন চিহ্নিত করুন' : 'Mark completed')}
                          className="mt-0.5 text-[#0F766E] hover:scale-105 transition cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          {checked ? (
                            <CheckCircle2 className="w-5 h-5 text-[#0D9488]" />
                          ) : (
                            <Circle className="w-5 h-5 text-slate-400" />
                          )}
                        </button>
                      ) : (
                        <span className="mt-0.5 w-5 h-5 rounded-full bg-[#E6F6F4] text-[#0F766E] flex items-center justify-center text-[11px] font-bold shrink-0">
                          {idx + 1}
                        </span>
                      )}

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-[#F0F7F6] text-[#0F766E] border border-[#CDE7E2] text-[10px] font-bold">
                            {isBn ? cat.bn : cat.en}
                          </span>
                          {item.priority === 'high' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-bold">
                              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                              {isBn ? 'অগ্রাধিকার' : 'Priority'}
                            </span>
                          )}
                        </div>

                        <p className={`text-sm font-bold ${checked ? 'line-through text-slate-500' : 'text-[#102A43]'}`}>
                          {item.title}
                        </p>
                        <p className="text-xs text-[#486581] leading-relaxed">{item.detail}</p>

                        {showRules && item.rule_reason && (
                          <p className="text-[11px] text-[#0F766E] bg-[#F0FDFA] border border-[#CDE7E2] rounded-lg px-2.5 py-1.5">
                            <strong>{isBn ? 'নিয়মের কারণ: ' : 'Rule basis: '}</strong>
                            {item.rule_reason}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          {item.linked_article_id && (
                            <Link
                              to={`/knowledge/articles/${item.linked_article_id}`}
                              className="inline-flex items-center gap-1 text-xs font-bold text-[#0F766E] hover:underline"
                            >
                              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{isBn ? 'সম্পর্কিত গাইড পড়ুন' : 'Read verified guide'}</span>
                            </Link>
                          )}
                          {item.linked_route && !item.linked_route.startsWith('/knowledge/articles/') && (
                            <Link
                              to={item.linked_route}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#334E68] hover:text-[#0F766E]"
                            >
                              <span>{isBn ? 'সংশ্লিষ্ট পাতা খুলুন' : 'Open action'}</span>
                              <ArrowRight className="w-3 h-3" aria-hidden="true" />
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </ClinicalCard>
  );
}

export default ActionPlannerPanel;
