import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  Database,
  FileCheck2,
  FlaskConical,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import API from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import ClinicalCard from '../components/ui/ClinicalCard';
import MedicalButton from '../components/ui/MedicalButton';

function AiGovernanceDashboard({ adminMode = false }) {
  const { lang } = useLanguage();
  const isBn = lang === 'bn';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadGovernance = async () => {
    setLoading(true);
    setError('');
    try {
      const endpoint = adminMode ? '/api/admin/ai-governance' : '/api/ai/governance';
      const res = await API.get(endpoint);
      setData(res.data);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(
        typeof detail === 'string'
          ? detail
          : isBn
          ? 'এআই গভর্নেন্স তথ্য লোড করা যায়নি।'
          : 'Failed to load AI governance snapshot.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGovernance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminMode]);

  const integrity = data?.artifact_integrity;
  const evalSum = data?.verified_evaluation_summary || {};
  const diabd = evalSum.diabd || {};
  const who = evalSum.who_chart || {};
  const pima = evalSum.pima || {};
  const cleveland = evalSum.cleveland || {};
  const fullRegistry = Array.isArray(data?.full_model_registry) ? data.full_model_registry : [];
  const datasets = Array.isArray(data?.dataset_registry) ? data.dataset_registry : [];

  const inner = (
    <div className={`space-y-6 ${isBn ? 'font-bengali' : ''}`}>
      {/* Calm, High-Contrast CareNexa Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#F0FDFA] via-[#FFFFFF] to-[#EFF6FF] border border-[#CDE7E2] text-[#102A43] p-6 sm:p-8 shadow-clinical-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E6F6F4] border border-[#B2E5DD] text-[#0F766E] text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
              <span>
                {isBn
                  ? 'CareNexa AI গভর্নেন্স, প্রোভেন্যান্স ও আর্টিফ্যাক্ট ইন্টেগ্রিটি'
                  : 'CareNexa AI Governance, Provenance & Artifact Integrity'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight text-[#102A43]">
              {isBn
                ? 'স্বচ্ছ মডেল রেজিস্ট্রি, যাচাইকৃত মেট্রিক্স ও লাইভ SHA-256 অডিট'
                : 'Transparent Model Registry, Verified Metrics & Live SHA-256 Audit'}
            </h1>
            <p className="text-sm sm:text-base text-[#334E68] leading-relaxed">
              {isBn
                ? 'প্রতিটি মডেল, ডেটাসেট উৎস, ভুল পজিটিভ/মিসড কেস, HTTP 410 সীমাবদ্ধতা এবং ডিস্কে থাকা মডেল ফাইলের লাইভ SHA-256 হ্যাশ এখানে সরাসরি যাচাই করে দেখানো হয়।'
                : 'Inspect every registered model, dataset provenance, locked-test false positives/negatives, HTTP 410 safety quarantines, and live on-disk SHA-256 artifact checksums.'}
            </p>
          </div>
          <div className="flex flex-col items-start sm:items-end gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-[11px] font-extrabold tracking-wide">
              {data?.governance || 'NOT SUBMITTED — NOT APPROVED — NO RECRUITMENT AUTHORIZED'}
            </span>
            <MedicalButton
              variant="outline"
              size="sm"
              onClick={loadGovernance}
              loading={loading}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              {isBn ? 'পুনরায় SHA-256 যাচাই করুন' : 'Re-verify SHA-256'}
            </MedicalButton>
          </div>
        </div>
      </div>

      {/* Regulatory & MBBS Non-Endorsement Disclosure */}
      <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] text-xs text-[#78350F] flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-extrabold text-[#92400E]">
            {isBn
              ? 'ক্লিনিক্যাল ও প্রাতিষ্ঠানিক সীমাবদ্ধতা (BMRC / DGHS অনুমোদন নেই)'
              : 'Governance & Clinical Boundary (No BMRC / DGHS Approval)'}
          </p>
          <p className="leading-relaxed">
            {isBn
              ? 'এই সিস্টেমটি স্বাধীনভাবে ক্লিনিক্যালি ভ্যালিডেটেড নয়, কোনো হাসপাতালের প্রাতিষ্ঠানিক অংশীদারিত্ব নেই এবং কোনো রোগী নিয়োগের অনুমোদন নেই। পূর্ববর্তী VitaGuard AI ওয়েবসাইটটি একজন MBBS চিকিৎসক পর্যালোচনা করে লিখিত UX/ক্লিনিক্যাল পরামর্শ দিয়েছিলেন — এটি ক্লিনিক্যাল ভ্যালিডেশন বা প্রাতিষ্ঠানিক অনুমোদন নয়।'
              : data?.mbbs_review_notice ||
                'Not independently clinically validated, no BMRC/DGHS approval, no hospital partnerships, and no authorized patient recruitment. Prior MBBS physician feedback is qualitative UX/clinical review only — NOT clinical validation or endorsement.'}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
          {error}
        </div>
      )}

      {loading && !data ? (
        <ClinicalCard>
          <p className="text-sm text-[#475569] py-8 text-center">
            {isBn ? 'লাইভ SHA-256 আর্টিফ্যাক্ট ও মডেল রেজিস্ট্রি যাচাই হচ্ছে…' : 'Running live SHA-256 artifact & registry verification…'}
          </p>
        </ClinicalCard>
      ) : data ? (
        <>
          {/* Section 1: Four Separated Pathways & Verified Error Analysis */}
          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-extrabold text-[#102A43]">
              {isBn
                ? '১. চারটি পৃথক পাথওয়ের স্থিতি ও যাচাইকৃত ত্রুটি বিশ্লেষণ'
                : '1. Four Separated Pathways & Verified Evaluation Metrics'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* DiaBD Experimental */}
              <ClinicalCard className="border-l-4 !border-l-[#D97706]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#B45309]">
                      {isBn ? 'পরীক্ষামূলক স্ক্রিনিং সূচক' : 'EXPERIMENTAL SCREENING INDEX'}
                    </span>
                    <h3 className="text-base font-extrabold text-[#102A43] mt-0.5">
                      Bangladesh DiaBD ({diabd.model || 'XGBClassifier'})
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] text-[11px] font-bold">
                    {isBn ? 'কাটঅফ ০.৫১' : 'Cutoff 0.51'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 text-center">
                  <div className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div className="text-[10px] font-bold text-[#64748B]">
                      {isBn ? 'প্রিসিশন' : 'Precision'}
                    </div>
                    <div className="text-sm font-extrabold text-[#B91C1C] tabular-nums">
                      {((diabd.precision ?? 0.1159) * 100).toFixed(2)}%
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div className="text-[10px] font-bold text-[#64748B]">
                      {isBn ? 'রিকল' : 'Recall'}
                    </div>
                    <div className="text-sm font-extrabold text-[#0F766E] tabular-nums">
                      {((diabd.recall ?? 0.5846) * 100).toFixed(2)}%
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#FEF2F2] border border-[#FECACA]">
                    <div className="text-[10px] font-bold text-[#B91C1C]">
                      {isBn ? 'ভুল অ্যালার্ম (FP)' : 'False Positives'}
                    </div>
                    <div className="text-sm font-extrabold text-[#B91C1C] tabular-nums">
                      {diabd.false_positives ?? 290}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A]">
                    <div className="text-[10px] font-bold text-[#B45309]">
                      {isBn ? 'মিসড কেস (FN)' : 'Missed (FN)'}
                    </div>
                    <div className="text-sm font-extrabold text-[#B45309] tabular-nums">
                      {diabd.false_negatives ?? 27} / {(diabd.true_positives ?? 38) + (diabd.false_negatives ?? 27)}
                    </div>
                  </div>
                </div>

                <ul className="mt-3 space-y-1 text-xs text-[#475569] list-disc pl-4">
                  <li>
                    {isBn
                      ? `লকড টেস্টে (${diabd.test_rows ?? 1024} সারি): প্রিসিশন ১১.৫৯%, ভুল অ্যালার্ম ২৯০টি এবং ৬৫ পজিটিভের মধ্যে ২৭টি মিস হয়েছে।`
                      : `Locked test (${diabd.test_rows ?? 1024} rows): 11.59% precision, 290 false positives vs 38 true positives, 27 missed cases.`}
                  </li>
                  <li>
                    {isBn
                      ? 'অফলাইন বয়সভিত্তিক বিশ্লেষণে ≤৪০ বছর বয়সীদের ৫৩ পজিটিভের মধ্যে বয়সসহ ১৩টি শনাক্ত হয়েছিল (বয়স বাদে ২৬টি, তবে ভুল অ্যালার্ম ১২৪৫ → ১৫২১ বাড়ে)।'
                      : 'Offline age subgroup research: 13/53 younger positives (<=40) detected with age vs 26/53 without age (FPs rose 1,245 -> 1,521; AP dropped 0.1466 -> 0.1326).'}
                  </li>
                </ul>
              </ClinicalCard>

              {/* WHO South Asia Eligible Lookup */}
              <ClinicalCard className="border-l-4 !border-l-[#0D9488]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F766E]">
                      {isBn ? 'প্রকাশিত নিয়মভিত্তিক চার্ট (ML নয়)' : 'ELIGIBLE PUBLISHED CHART LOOKUP'}
                    </span>
                    <h3 className="text-base font-extrabold text-[#102A43] mt-0.5">
                      WHO South Asia 10-Year CVD Chart
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] text-[11px] font-bold">
                    {who.consistency_cells || '700/700 matched'}
                  </span>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-[#475569] list-disc pl-4">
                  <li>
                    {isBn
                      ? 'শুধুমাত্র ৪০–৭৪ বছর বয়সীদের জন্য প্রযোজ্য যাদের পূর্বে হার্ট অ্যাটাক বা স্ট্রোক হয়নি (পূর্বের হৃদরোগ থাকলে সেফটি গেট হিসাব বন্ধ করে)।'
                      : 'Strictly restricted to ages 40–74 with no prior heart attack or stroke (safety gate blocks lookup if prior CVD is reported).'}
                  </li>
                  <li>
                    {isBn
                      ? '৭০০/৭০০ ঘর প্রকাশিত WHO টেবিলের সাথে মিলেছে — এটি লুকআপ যাচাই, কোনো ML অ্যাকিউরেসি বা স্থানীয় ক্লিনিক্যাল ভ্যালিডেশন নয়।'
                      : '700/700 cells verified against published WHO matrix — lookup consistency check only, NOT ML accuracy or local clinical validation.'}
                  </li>
                </ul>
              </ClinicalCard>

              {/* Pima Quarantined */}
              <ClinicalCard className="border-l-4 !border-l-[#DC2626]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#B91C1C]">
                      {isBn ? 'সিন্থেটিক ডেমো-অনলি (HTTP 410 কোয়ারেন্টাইন)' : 'SYNTHETIC DEMO ONLY — COMPROMISED'}
                    </span>
                    <h3 className="text-base font-extrabold text-[#102A43] mt-0.5">
                      Pima Diabetes Historical Model
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-[11px] font-mono font-bold inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" /> HTTP 410
                  </span>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-[#475569] list-disc pl-4">
                  <li>
                    {isBn
                      ? 'পুরনো ৮৭.৬৬% অ্যাকিউরেসি দাবি বাতিল: অনুপস্থিত ইনসুলিন মান আউটকাম দেখে পূরণ করায় টার্গেট লিকেজ হয়েছিল।'
                      : 'Legacy 87.66% accuracy claim is INVALID due to outcome-conditioned missing insulin imputation target leakage.'}
                  </li>
                  <li>
                    {isBn
                      ? `লিকেজ-মুক্ত রিসার্চ রেফারেন্স: OOF PR-AUC ${pima.leakage_free_oof_pr_auc ?? 0.7166}, Brier ${pima.leakage_free_oof_brier ?? 0.1627}। ব্যক্তিগত এন্ডপয়েন্ট HTTP 410 এবং ফলাফল কখনো রোগীর ইতিহাসে সেভ হয় না।`
                      : `Leakage-free benchmark: OOF PR-AUC ${pima.leakage_free_oof_pr_auc ?? 0.7166}, Brier ${pima.leakage_free_oof_brier ?? 0.1627}. Personal endpoints return HTTP 410; synthetic demos never enter patient reports.`}
                  </li>
                </ul>
              </ClinicalCard>

              {/* Cleveland Quarantined */}
              <ClinicalCard className="border-l-4 !border-l-[#64748B]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#475569]">
                      {isBn ? 'সিন্থেটিক ডেমো-অনলি (রেফারেল কোহর্ট)' : 'SYNTHETIC DEMO ONLY — REFERRAL COHORT'}
                    </span>
                    <h3 className="text-base font-extrabold text-[#102A43] mt-0.5">
                      Cleveland 1984 Cardiovascular Model
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-[#334155] text-[11px] font-mono font-bold inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" /> HTTP 410
                  </span>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-[#475569] list-disc pl-4">
                  <li>
                    {isBn
                      ? `১৯৮৪ সালের যুক্তরাষ্ট্রের ক্যাথেটারাইজেশন রেফারেল ডেটা (২৯৭ সারি; ৬০-সারি লকড টেস্টে ${((cleveland.accuracy ?? 0.9167) * 100).toFixed(2)}%) — এটি কমিউনিটি স্ক্রিনিংয়ের জন্য যাচাইকৃত নয়।`
                      : `1984 US catheterization referral cohort (297 rows; ${((cleveland.accuracy ?? 0.9167) * 100).toFixed(2)}% on 60-row locked test) — NOT established for community screening.`}
                  </li>
                  <li>
                    {isBn
                      ? 'লজিস্টিক রিগ্রেশনের গ্লোবাল সহগ ব্যবহৃত হয় (লোকাল SHAP নয়)। ব্যক্তিগত এন্ডপয়েন্ট HTTP 410।'
                      : 'Uses global logistic regression coefficients (not local SHAP). Personal endpoints retired with HTTP 410.'}
                  </li>
                </ul>
              </ClinicalCard>
            </div>
            {evalSum.offline_candidates_decision && (
              <div className="p-3.5 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] text-xs text-[#115E59]">
                <strong>{isBn ? 'অফলাইন রিসার্চ ক্যান্ডিডেট সিদ্ধান্ত:' : 'Offline Candidate Decision:'}</strong>{' '}
                {evalSum.offline_candidates_decision}
              </div>
            )}
          </section>

          {/* Section 2: Live On-Disk SHA-256 Artifact Integrity */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-[#102A43] inline-flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
                {isBn
                  ? '২. লাইভ SHA-256 মডেল আর্টিফ্যাক্ট ইন্টেগ্রিটি যাচাই'
                  : '2. Live On-Disk SHA-256 Artifact Integrity Verification'}
              </h2>
              {integrity && (
                <span
                  className={`px-3 py-1 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 ${
                    integrity.all_matched
                      ? 'bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]'
                      : 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA]'
                  }`}
                >
                  {integrity.all_matched ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  {integrity.matched}/{integrity.total} {isBn ? 'আর্টিফ্যাক্ট অক্ষত (MATCH)' : 'Artifacts MATCH'}
                </span>
              )}
            </div>

            <ClinicalCard padding="p-0" className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#F6FAF9] border-b border-[#DCE7E5] text-[#475569] uppercase text-[10px] font-extrabold">
                    <tr>
                      <th className="py-3 px-4">{isBn ? 'আর্টিফ্যাক্ট পাথ' : 'Artifact Path'}</th>
                      <th className="py-3 px-3">{isBn ? 'গ্রুপ' : 'Group'}</th>
                      <th className="py-3 px-3">{isBn ? 'সাইজ' : 'Bytes'}</th>
                      <th className="py-3 px-3">SHA-256</th>
                      <th className="py-3 px-4 text-right">{isBn ? 'অবস্থা' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {(integrity?.artifacts || []).map((art) => (
                      <tr key={art.path} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-4 font-mono font-semibold text-[#102A43] break-all">
                          {art.path}
                        </td>
                        <td className="py-2.5 px-3 text-[#475569]">{art.group}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-[#475569]">
                          {art.bytes != null ? art.bytes.toLocaleString() : '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[#475569]">
                          {art.actual_sha256 ? `${art.actual_sha256.slice(0, 16)}…` : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              art.status === 'MATCH'
                                ? 'bg-[#DCFCE7] text-[#15803D]'
                                : 'bg-[#FEE2E2] text-[#B91C1C]'
                            }`}
                          >
                            {art.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {integrity?.verified_at && (
                <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] text-[11px] text-[#64748B]">
                  {isBn ? 'সর্বশেষ লাইভ হ্যাশ যাচাই:' : 'Last live disk checksum verification:'}{' '}
                  <span className="font-mono">{integrity.verified_at}</span>
                </div>
              )}
            </ClinicalCard>
          </section>

          {/* Section 3: Full Model Registry (7 Entries) */}
          {fullRegistry.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base sm:text-lg font-extrabold text-[#102A43]">
                {isBn
                  ? `৩. সম্পূর্ণ মডেল রেজিস্ট্রি (${fullRegistry.length}টি এন্ট্রি — প্রোডাকশন ও অফলাইন ক্যান্ডিডেটসহ)`
                  : `3. Complete Model Registry (${fullRegistry.length} Entries — Active & Frozen Offline Candidates)`}
              </h2>
              <ClinicalCard padding="p-0" className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-[#F6FAF9] border-b border-[#DCE7E5] text-[#475569] uppercase text-[10px] font-extrabold">
                      <tr>
                        <th className="py-3 px-4">{isBn ? 'আইডি / পাথওয়ে' : 'ID / Pathway'}</th>
                        <th className="py-3 px-3">{isBn ? 'সংস্করণ' : 'Version'}</th>
                        <th className="py-3 px-3">{isBn ? 'স্থিতি' : 'Status'}</th>
                        <th className="py-3 px-3">{isBn ? 'অনুমোদিত ব্যবহার' : 'Permitted Use'}</th>
                        <th className="py-3 px-4 text-right">{isBn ? 'যাচাই' : 'Integrity'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {fullRegistry.map((entry) => (
                        <tr key={entry.id} className="hover:bg-[#F8FAFC] align-top">
                          <td className="py-3 px-4">
                            <div className="font-bold text-[#102A43]">{entry.id}</div>
                            <div className="text-[11px] text-[#64748B]">{entry.dataset}</div>
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-[#0F766E] font-bold">
                            {entry.version}
                          </td>
                          <td className="py-3 px-3">
                            <span className="px-2 py-0.5 rounded-lg bg-[#F1F5F9] text-[#334155] font-mono text-[10px] font-bold">
                              {entry.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-[#475569] max-w-md leading-relaxed">
                            {entry.permitted_use}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                entry.integrity_verified
                                  ? 'bg-[#DCFCE7] text-[#15803D]'
                                  : 'bg-[#FEF3C7] text-[#B45309]'
                              }`}
                            >
                              {entry.integrity_verified ? 'VERIFIED' : 'CHECK'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </ClinicalCard>
            </section>
          )}

          {/* Section 4: Dataset Provenance & Licensing */}
          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-extrabold text-[#102A43] inline-flex items-center gap-2">
              <Database className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
              {isBn ? '৪. ডেটাসেট প্রোভেন্যান্স ও লাইসেন্স অবস্থা' : '4. Dataset Provenance & Redistribution Status'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {datasets.map((ds) => (
                <div
                  key={ds.name}
                  className="p-4 rounded-2xl bg-white border border-[#DCE7E5] space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#102A43] text-sm">{ds.name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10px] font-bold">
                      Redistribution: {ds.redistribution || ds.license}
                    </span>
                  </div>
                  <p className="text-[#475569]">
                    <strong>{isBn ? 'উৎস:' : 'Source:'}</strong> {ds.source} ({ds.rows} rows)
                  </p>
                  <p className="text-[#334155] leading-relaxed">{ds.intended_use}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Section 5: Bangladesh Research Transparency, Dataset Audit & Future Roadmap (Option 1 — Production Locked) */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-[#102A43] inline-flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
                {isBn
                  ? '৫. বাংলাদেশি গবেষণা স্বচ্ছতা, ডেটাসেট তুলনা ও ভবিষ্যৎ রোডম্যাপ'
                  : '5. Bangladesh Research Transparency, Dataset Audit & Future Roadmap'}
              </h2>
              <span className="px-2.5 py-1 rounded-full bg-[#E6F6F4] border border-[#B2E5DD] text-[#0F766E] text-[11px] font-extrabold">
                {isBn
                  ? 'অপশন ১: প্রোডাকশন DiaBD লকড (০.৫১)'
                  : 'Option 1: Production DiaBD Locked (0.51)'}
              </span>
            </div>

            {/* 5.1 Six Plain-Language Scientific Explanations */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                {
                  badgeEn: 'Low Precision (11.59%)',
                  badgeBn: 'কম প্রিসিশন (১১.৫৯%)',
                  titleEn: 'Why is DiaBD precision only 11.59%?',
                  titleBn: 'DiaBD প্রিসিশন মাত্র ১১.৫৯% কেন?',
                  bodyEn:
                    'Only 65 of 1,024 locked-test adults (6.35%) had diabetes. Catching 38 of 65 cases (58.46% recall) using 6 non-lab inputs also raises 290 false alerts (38 / 328 = 11.59%). An elevated score means consider a doctor-guided blood test, never a diagnosis.',
                  bodyBn:
                    'লকড টেস্টে ১,০২৪ জনের মধ্যে মাত্র ৬৫ জন (৬.৩৫%) ডায়াবেটিস পজিটিভ ছিলেন। রক্ত পরীক্ষা ছাড়া ৬টি তথ্যে ৩৮ জনকে ধরতে গিয়ে (৫৮.৪৬% রিকল) ২৯০ জন সুস্থ মানুষকেও সতর্কতা দেখাতে হয়েছে (৩৮/৩২৮ = ১১.৫৯%)। তাই বেশি স্কোর মানে রোগ নির্ণয় নয়—শুধু ডাক্তারের পরামর্শে সুগার পরীক্ষার ইঙ্গিত।',
                },
                {
                  badgeEn: 'Class Imbalance (~6.3%)',
                  badgeBn: 'ক্লাস ইমব্যালেন্স (~৬.৩%)',
                  titleEn: 'Why does class imbalance matter?',
                  titleBn: 'ডেটায় ক্লাস ইমব্যালেন্স কেন গুরুত্বপূর্ণ?',
                  bodyEn:
                    'Because 93.65% of rows are negative, a useless model predicting "No" for everyone scores 93.65% accuracy while catching 0 patients. Our locked model has 69.04% accuracy precisely because it trades raw accuracy for recall — making PR-AUC and confusion counts essential.',
                  bodyBn:
                    '৯৩.৬৫% মানুষ ডায়াবেটিসমুক্ত হওয়ায় কোনো অকেজো মডেল সবাইকে "না" বললেও ৯৩.৬৫% অ্যাকিউরেসি পাবে, অথচ একজন রোগীও ধরবে না। তাই আমাদের মডেল ৬৯.০৪% অ্যাকিউরেসির বদলে প্রিসিশন, রিকল, PR-AUC ও ভুলের সংখ্যা সরাসরি প্রকাশ করে।',
                },
                {
                  badgeEn: '290 FP vs 27 FN',
                  badgeBn: '২৯০ ভুল অ্যালার্ম বনাম ২৭ মিস',
                  titleEn: 'Why do false positives and missed cases both matter?',
                  titleBn: 'ভুল অ্যালার্ম ও মিসড কেস—দুটোই কেন ঝুঁকিপূর্ণ?',
                  bodyEn:
                    '290 false positives add patient worry, travel cost, and extra load on Upazila Health Complexes. 27 missed cases (including low recall in adults aged <=40: 0/8 in ages 21–30 and 37.78% in 31–40) risk false reassurance and delayed care.',
                  bodyBn:
                    '২৯০টি ভুল অ্যালার্ম মানুষের দুশ্চিন্তা, যাতায়াত খরচ ও উপজেলা স্বাস্থ্য কমপ্লেক্সে চাপ বাড়ায়। অন্যদিকে ৬৫ পজিটিভের ২৭টি মিস হওয়া (বিশেষত ২১–৩০ বয়সে ০/৮ এবং ৩১–৪০ বয়সে ৩৭.৭৮% রিকল) ভুল স্বস্তি দিয়ে চিকিৎসায় দেরি ঘটাতে পারে।',
                },
                {
                  badgeEn: 'Bangladesh Data Gaps',
                  badgeBn: 'বাংলাদেশি ডেটার ঘাটতি',
                  titleEn: 'Why could new Bangladesh-specific data help?',
                  titleBn: 'নতুন বাংলাদেশি ডেটা ভবিষ্যতে কীভাবে সাহায্য করতে পারে?',
                  bodyEn:
                    'DiaBD lacks waist circumference, sampling weights, and lab FPG confirmation, and has only 8 positives aged 21–30. National surveys (WHO STEPS 2018 & BDHS 2022) enable testing central obesity and calibration — with zero gains promised before experiments.',
                  bodyBn:
                    'DiaBD ডেটায় কোমরের মাপ, জাতীয় ওয়েট ও ল্যাব ফাস্টিং গ্লুকোজ নেই; ২১–৩০ বয়সে পজিটিভ মাত্র ৮টি। জাতীয় WHO STEPS 2018 ও BDHS 2022 ডেটায় ভবিষ্যতে কোমরের মাপ ও ক্যালিব্রেশন পরীক্ষা করা যাবে—তবে পরীক্ষার আগে উন্নতির কোনো গ্যারান্টি নেই।',
                },
                {
                  badgeEn: 'Data Ethics & DUA',
                  badgeBn: 'ডেটা নৈতিকতা ও অনুমতি',
                  titleEn: 'Why do gated national datasets require permission?',
                  titleBn: 'গেটেড জাতীয় ডেটাসেটে আনুষ্ঠানিক অনুমতি লাগে কেন?',
                  bodyEn:
                    'WHO STEPS 2018 and BDHS 2022 contain citizen health records protected by NIPSOM, WHO, NIPORT, and DHS agreements (non-commercial ethics and publication oversight). CareNexa AI audited public codebooks only and never bypassed access controls.',
                  bodyBn:
                    'WHO STEPS 2018 ও BDHS 2022 নাগরিকদের সংবেদনশীল স্বাস্থ্যতথ্য ধারণ করে, যা NIPSOM, WHO, NIPORT ও DHS-এর ডেটা চুক্তির আওতায় সুরক্ষিত। CareNexa AI কেবল পাবলিক কোডবুক যাচাই করেছে—কোনো লগইন বা শর্ত বাইপাস করেনি।',
                },
                {
                  badgeEn: 'Strict Model Isolation',
                  badgeBn: 'প্রোডাকশন থেকে পৃথকীকরণ',
                  titleEn: 'Why must research models stay separate from production?',
                  titleBn: 'গবেষণার মডেল প্রোডাকশন থেকে আলাদা রাখা কেন জরুরি?',
                  bodyEn:
                    'Offline research models (such as our 7-feature harmonized artifact or spline candidates) are NOT externally validated or approved. Swapping production silently breaks SHA-256 reproducibility and introduces unverified clinical risk.',
                  bodyBn:
                    'অফলাইন গবেষণার মডেল (যেমন ৭-ফিচারের হারমোনাইজড বা স্প্লাইন মডেল) এখনো স্বাধীন ডেটায় যাচাই বা অনুমোদিত নয়। যাচাই ছাড়া প্রোডাকশন বদলালে SHA-256 স্বচ্ছতা নষ্ট হয় এবং অজানা ক্লিনিক্যাল ঝুঁকি তৈরি হতে পারে।',
                },
              ].map((card) => (
                <div
                  key={card.titleEn}
                  className="p-4 rounded-2xl bg-white border border-[#DCE7E5] space-y-2 shadow-clinical-xs"
                >
                  <span className="inline-block px-2 py-0.5 rounded-full bg-[#F0FDFA] border border-[#CCFBF1] text-[#0F766E] text-[10px] font-extrabold">
                    {isBn ? card.badgeBn : card.badgeEn}
                  </span>
                  <h3 className="text-sm font-extrabold text-[#102A43] leading-snug">
                    {isBn ? card.titleBn : card.titleEn}
                  </h3>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    {isBn ? card.bodyBn : card.bodyEn}
                  </p>
                </div>
              ))}
            </div>

            {/* 5.2 Community-Based vs. Hospital-Referred Bangladesh Dataset Comparison */}
            <ClinicalCard padding="p-0" className="overflow-hidden">
              <div className="px-4 py-3 bg-[#F6FAF9] border-b border-[#DCE7E5] flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-extrabold text-[#102A43]">
                  {isBn
                    ? 'বাংলাদেশ ডায়াবেটিস ডেটাসেট তুলনা: কমিউনিটি স্ক্রিনিং বনাম হাসপাতাল-রেফার্ড কোহর্ট'
                    : 'Bangladesh Diabetes Dataset Comparison: Community-Based Screening vs. Hospital-Referred Cohorts'}
                </h3>
                <span className="text-[11px] font-semibold text-[#475569]">
                  {isBn
                    ? 'কোনো গেটেড মাইক্রোডেটা ডাউনলোড করা হয়নি'
                    : 'Zero gated microdata downloaded'}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] uppercase text-[10px] font-extrabold">
                    <tr>
                      <th className="py-2.5 px-4">{isBn ? 'ডেটাসেট ও ধরন' : 'Dataset & Setting'}</th>
                      <th className="py-2.5 px-3">{isBn ? 'জনসংখ্যা ও নমুনা' : 'Population & Sample'}</th>
                      <th className="py-2.5 px-3">{isBn ? 'ফলাফল সংজ্ঞা ও অনুপস্থিত তথ্য' : 'Outcome & Key Gaps'}</th>
                      <th className="py-2.5 px-3">{isBn ? 'অ্যাক্সেস ও ফিচার সামঞ্জস্য' : 'Access & Compatibility'}</th>
                      <th className="py-2.5 px-4">{isBn ? 'যথাযথ গবেষণা ব্যবহার' : 'Appropriate Research Use'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] align-top">
                    <tr className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-[#102A43]">WHO STEPS Bangladesh 2018</div>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold">
                          {isBn ? 'কমিউনিটি-ভিত্তিক জাতীয় সার্ভে' : 'Community-Based Survey'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[#334155]">
                        {isBn
                          ? '১৮–৬৯ বছর, ৮ বিভাগ (৪৯৫ PSU); N = ৮,১৮৫ (৮,০১৮ কোমরের মাপ, ৭,০৫৭ ভেনাস FPG)'
                          : 'Ages 18–69, all 8 divisions (495 PSUs); N = 8,185 (8,018 waist, 7,057 venous FPG)'}
                      </td>
                      <td className="py-3 px-3 text-[#475569]">
                        {isBn
                          ? 'ভেনাস ফাস্টিং গ্লুকোজ (mg/dL, >=১২৬) ও ওষুধের তথ্য; পারিবারিক ইতিহাস নেই (০/৪২৫); ৮৮৮ রিফিউজাল কোড ও ১৩৯ গর্ভবতী বাদ দিতে হয়।'
                          : 'Venous FPG (mg/dL, >=126) + meds; no family history (0/425); strip 888 sentinels & 139 pregnant rows; excludes 70+.'}
                      </td>
                      <td className="py-3 px-3 text-[#475569]">
                        <span className="font-bold text-[#92400E]">
                          {isBn ? 'WHO লাইসেন্সড অ্যাক্সেস (গেটেড)' : 'WHO Licensed Access (Gated)'}
                        </span>
                        <div className="mt-0.5">
                          {isBn
                            ? 'DiaBD-র ৭/৮ ফিচার সামঞ্জস্যপূর্ণ + কোমর (m14), তামাক, GPAQ।'
                            : '7/8 DiaBD features match + waist (m14), tobacco, GPAQ.'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#0F766E] font-medium">
                        {isBn
                          ? 'অনুমতি পেলে ৭-ফিচারের স্বাধীন এক্সটার্নাল ভ্যালিডেশন (২১–৬৯) ও পৃথক কোমর/লাইফস্টাইল গবেষণা।'
                          : 'Upon DUA: 7F external validation (21–69) & separate waist/lifestyle study.'}
                      </td>
                    </tr>

                    <tr className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-[#102A43]">BDHS 2022 (FR386)</div>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold">
                          {isBn ? 'কমিউনিটি-ভিত্তিক জাতীয় সার্ভে' : 'Community-Based Survey'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[#334155]">
                        {isBn
                          ? '১৮–৯৫+ বছর, ৮ বিভাগ (৬৭৪ ক্লাস্টার); বায়োমার্কার উপ-নমুনা ~১৩,৭৬০ জন পরীক্ষিত'
                          : 'Ages 18–95+, all 8 divisions (674 clusters); ~13,760 tested in biomarker subsample'}
                      </td>
                      <td className="py-3 px-3 text-[#475569]">
                        {isBn
                          ? 'ক্যাপিলারি HemoCue প্লাজমা-সমতুল্য FPG (mmol/L, >=৭.০); পূর্ণ ফাইলে ৭৫–৮২% কাঠামোগত অনুপস্থিতি; কোমর ও পারিবারিক ইতিহাস নেই।'
                          : 'Capillary HemoCue plasma-equiv FPG (mmol/L, >=7.0); 75–82% structural non-subsample missingness; no waist or family history.'}
                      </td>
                      <td className="py-3 px-3 text-[#475569]">
                        <span className="font-bold text-[#92400E]">
                          {isBn ? 'DHS নিবন্ধিত অ্যাক্সেস (গেটেড)' : 'DHS Registered Access (Gated)'}
                        </span>
                        <div className="mt-0.5">
                          {isBn
                            ? 'একই ৭/৮ DiaBD ফিচার (২১–৮০ বয়সসহ); কোমরের মডেল যাচাই সম্ভব নয়।'
                            : 'Same 7/8 DiaBD features (covers 21–80); cannot validate waist models.'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#0F766E] font-medium">
                        {isBn
                          ? 'অনুমতি পেলে ৪.৫ বছর পরের টেম্পোরাল এক্সটার্নাল ভ্যালিডেশন (৭-ফিচার)।'
                          : 'Upon DUA: 4.5-year temporal external validation (7F) & intercept shift check.'}
                      </td>
                    </tr>

                    <tr className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-[#102A43]">UCI Sylhet Early-Stage Diabetes</div>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10px] font-bold">
                          {isBn ? 'হাসপাতাল-রেফার্ড (লক্ষণভিত্তিক)' : 'Hospital-Referred Cohort'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[#334155]">
                        {isBn
                          ? 'সিলেট ডায়াবেটিস হাসপাতালের ৫২০ জন রোগী (৬১.৫% পজিটিভ — তীব্র রেফারেল বায়াস)'
                          : '520 Sylhet Diabetes Hospital attendees (61.5% positive — severe referral bias)'}
                      </td>
                      <td className="py-3 px-3 text-[#475569]">
                        {isBn
                          ? 'হাসপাতালের বাইনারি রোগ নির্ণয় ও ১৪টি লক্ষণ প্রশ্ন (পলিইউরিয়া, পলিডিপসিয়া ইত্যাদি); BMI, BP, কোমর ও FPG নেই।'
                          : 'Clinic diagnosis + 14 binary symptom flags (Polyuria, Polydipsia, etc.); lacks continuous BMI, BP, waist, and FPG.'}
                      </td>
                      <td className="py-3 px-3 text-[#475569]">
                        <span className="font-bold text-[#15803D]">Open (UCI, CC BY 4.0)</span>
                        <div className="mt-0.5 text-[#B91C1C]">
                          {isBn ? 'DiaBD-র সাথে অসামঞ্জস্যপূর্ণ (Gate D)।' : 'Incompatible with DiaBD (Decision Gate D).'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#475569]">
                        {isBn
                          ? 'শুধু পৃথক লক্ষণভিত্তিক শিক্ষামূলক বিশ্লেষণ — কমিউনিটি স্ক্রিনিং ভ্যালিডেশনে নিষিদ্ধ।'
                          : 'Strictly separate symptomatic exploration only; never for community screening validation.'}
                      </td>
                    </tr>

                    <tr className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-[#102A43]">Pabna Diabetes Hospital Table</div>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-[10px] font-bold">
                          {isBn ? 'হাসপাতাল-রেফার্ড (ত্রুটিপূর্ণ/বাতিল)' : 'Hospital-Referred — Excluded'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[#334155]">
                        {isBn
                          ? '৪৬৫ জন নারীর পাবলিক টেবিল (রেপোতে মূল CSV নেই)'
                          : '465 women only (secondary summary; raw CSV not in repository)'}
                      </td>
                      <td className="py-3 px-3 text-[#475569]">
                        {isBn
                          ? 'ইউনিট ও পরিমাপে গুরুতর ত্রুটি: গ্লুকোজ ৫–৪৫, অসম্ভব স্কিনফোল্ড ২৯–৪০৬ মিমি, ৩৩৪/৪৬৫ ইনসুলিন শূন্য (৭১.৮%)।'
                          : 'Severe unit corruption: glucose 5–45, impossible skinfold 29–406 mm, 334/465 (71.8%) zero insulin, raw count vs pedigree.'}
                      </td>
                      <td className="py-3 px-3 text-[#475569]">
                        <span className="font-bold text-[#B91C1C]">
                          {isBn ? 'লাইসেন্স অযাচাইকৃত (Gate D & E)' : 'Unverified Provenance (Gate D & E)'}
                        </span>
                        <div className="mt-0.5 text-[#B91C1C]">
                          {isBn ? 'স্কোরিং স্থায়ীভাবে প্রত্যাখ্যাত।' : 'Permanently refused for scoring.'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#B91C1C] font-medium">
                        {isBn
                          ? 'ব্যবহার অযোগ্য (NOT EVALUABLE) — মনগড়া ইউনিট গুণক ব্যবহার নিষিদ্ধ।'
                          : 'NOT EVALUABLE — retained only as a negative data-quality audit case study.'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </ClinicalCard>

            {/* 5.3 Separate 7-Feature Harmonized Offline Research Artifact */}
            <ClinicalCard className="border-l-4 !border-l-[#0284C7] bg-[#F8FBFF]">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0369A1]">
                    <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
                    {isBn
                      ? 'পৃথক অফলাইন গবেষণা আর্টিফ্যাক্ট (প্রোডাকশনে লোড করা নয়)'
                      : 'SEPARATE OFFLINE RESEARCH ARTIFACT — NOT IN PRODUCTION'}
                  </span>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#102A43] font-mono break-all">
                    d1_7feat_steps_bdhs_harmonized_xgb_platt_research_v1.joblib
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-[11px] font-extrabold">
                  {isBn ? 'এক্সটার্নাল ভ্যালিডেশন বাকি' : 'NOT EXTERNALLY VALIDATED'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3 text-xs text-[#334155]">
                <ul className="space-y-1 list-disc pl-4">
                  <li>
                    <strong>{isBn ? 'অবস্থান ও SHA-256:' : 'Verified File & SHA-256:'}</strong>{' '}
                    <span className="font-mono">1,161,689</span> B ·{' '}
                    <span className="font-mono">f45d4ef481c0e855…</span>
                  </li>
                  <li>
                    <strong>{isBn ? 'প্রশিক্ষণ ডেটা ও ৭ ফিচার:' : 'Training & 7 Features:'}</strong>{' '}
                    {isBn
                      ? 'শুধু DiaBD ট্রেনিং সারি (৪,০৯৫); family_diabetes বাদ দেওয়া হয়েছে কারণ STEPS 2018 (০/৪২৫) ও BDHS 2022-এ এটি নেই।'
                      : 'Trained ONLY on DiaBD train rows (4,095; locked 1,024 test untouched). Drops family_diabetes (absent in STEPS 2018 & BDHS 2022).'}
                  </li>
                </ul>
                <ul className="space-y-1 list-disc pl-4">
                  <li>
                    <strong>{isBn ? 'অভ্যন্তরীণ নেস্টেড-CV ফলাফল:' : 'Internal 5x5 Nested-CV (DiaBD Train):'}</strong>{' '}
                    ROC-AUC <span className="font-mono font-bold">0.7230</span> (vs 8F 0.7213), PR-AUC{' '}
                    <span className="font-mono font-bold">0.1474</span> (Δ +0.0006, 95% CI [-0.0044, +0.0061]), Platt Brier{' '}
                    <span className="font-mono font-bold">0.05677</span>.
                  </li>
                  <li>
                    <strong>{isBn ? 'সতর্কতা:' : 'Guardrail:'}</strong>{' '}
                    {isBn
                      ? 'নামটি কেবল স্কিমা সামঞ্জস্য বোঝায়—এক্সটার্নাল ভ্যালিডেশন বা ক্লিনিক্যাল প্রস্তুতি নয়। প্রোডাকশন API কখনো এটি লোড করে না।'
                      : 'Filename reflects schema alignment ONLY — NOT external validation or clinical readiness. Strictly isolated from backend/app/.'}
                  </li>
                </ul>
              </div>
            </ClinicalCard>

            {/* 5.4 Phased Future Bangladesh Research Roadmap */}
            <ClinicalCard>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-extrabold text-[#102A43] inline-flex items-center gap-2">
                  <Compass className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  {isBn
                    ? 'ভবিষ্যৎ বাংলাদেশ-কেন্দ্রিক মডেল উন্নয়ন রোডম্যাপ (পরীক্ষার আগে কোনো উন্নতির প্রতিশ্রুতি নয়)'
                    : 'Future Bangladesh-Specific Research Roadmap (No Pre-Experiment Performance Promises)'}
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                {[
                  {
                    step: 'Phase 1',
                    titleEn: 'DUA & Ethics Clearance',
                    titleBn: 'ডেটা চুক্তি ও নৈতিক অনুমোদন',
                    descEn:
                      'Obtain lawful WHO STEPS 2018 (4 non-commercial/co-authorship terms), DHS Program BDHS 2022 access, and BMRC/IRB protocol approval.',
                    descBn:
                      'WHO STEPS 2018 (৪ শর্তসহ) ও BDHS 2022-এর বৈধ গবেষক অনুমতি এবং BMRC/IRB নৈতিক প্রোটোকল অনুমোদন সংগ্রহ।',
                  },
                  {
                    step: 'Phase 2',
                    titleEn: 'Zero-Tuning 7F External Validation',
                    titleBn: '৭-ফিচারের এক্সটার্নাল ভ্যালিডেশন',
                    descEn:
                      'Score the frozen 7F offline artifact on STEPS 2018 (21–69, venous FPG) and BDHS 2022 (21–80, HemoCue FPG), separating undiagnosed (L1) vs treated (L2).',
                    descBn:
                      'অনুমোদিত STEPS 2018 (২১–৬৯) ও BDHS 2022 (২১–৮০) ডেটায় অফলাইন ৭-ফিচার মডেল যাচাই এবং অশনাক্ত (L1) বনাম চিকিৎসাপ্রাপ্ত (L2) কেস আলাদা করা।',
                  },
                  {
                    step: 'Phase 3',
                    titleEn: 'Waist & Multi-Model Benchmark',
                    titleBn: 'কোমরের মাপ ও মাল্টি-মডেল বেঞ্চমার্ক',
                    descEn:
                      'Evaluate Logistic Regression, XGBoost, LightGBM, and CatBoost via PSU-grouped nested CV adding waist/WHtR & tobacco, audited by PR curves, calibration, subgroups, and Decision-Curve Analysis.',
                    descBn:
                      'PSU-গ্রুপড নেস্টেড CV-তে কোমরের মাপ, WHtR ও তামাকসহ Logistic Regression, XGBoost, LightGBM ও CatBoost তুলনা—PR কার্ভ, ক্যালিব্রেশন, বয়স সাবগ্রুপ ও Decision-Curve Analysis সহ।',
                  },
                  {
                    step: 'Phase 4',
                    titleEn: 'Prospective Clinical Study',
                    titleBn: 'প্রস্পেক্টিভ ক্লিনিক্যাল ভ্যালিডেশন',
                    descEn:
                      'Conduct a BMRC/DGHS-reviewed prospective urban & rural Bangladesh study against paired FPG + HbA1c/OGTT under clinician oversight before any clinical deployment.',
                    descBn:
                      'ক্লিনিক্যাল ব্যবহারের আগে বাংলাদেশের শহর ও গ্রামে চিকিৎসকের তত্ত্বাবধানে FPG ও HbA1c/OGTT পরীক্ষার বিপরীতে BMRC/DGHS অনুমোদিত প্রস্পেক্টিভ গবেষণা।',
                  },
                ].map((phase) => (
                  <div
                    key={phase.step}
                    className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5"
                  >
                    <span className="inline-block px-2 py-0.5 rounded-md bg-[#0F766E] text-white text-[10px] font-extrabold">
                      {phase.step}
                    </span>
                    <div className="font-extrabold text-[#102A43]">
                      {isBn ? phase.titleBn : phase.titleEn}
                    </div>
                    <p className="text-[#475569] leading-relaxed">
                      {isBn ? phase.descBn : phase.descEn}
                    </p>
                  </div>
                ))}
              </div>
            </ClinicalCard>
          </section>

          {!adminMode && (
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/evaluation"
                className="px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-bold hover:bg-[#115E59]"
              >
                {isBn ? 'মডেল মূল্যায়ন ও ত্রুটি বিশ্লেষণ দেখুন' : 'View Model Evaluation & Error Analysis'}
              </Link>
              <Link
                to="/assistant"
                className="px-4 py-2 rounded-xl bg-white border border-[#DCE7E5] text-[#102A43] text-xs font-bold hover:bg-[#F0FDFA]"
              >
                {isBn ? 'বাংলা স্বাস্থ্য সহায়ক ব্যবহার করুন' : 'Ask Grounded Bengali Assistant'}
              </Link>
            </div>
          )}
        </>
      ) : null}
    </div>
  );

  if (adminMode) {
    return inner;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-12">
      {inner}
    </div>
  );
}

export default AiGovernanceDashboard;
