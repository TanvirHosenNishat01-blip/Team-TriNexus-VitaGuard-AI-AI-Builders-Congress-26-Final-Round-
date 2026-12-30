import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileCheck2,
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
