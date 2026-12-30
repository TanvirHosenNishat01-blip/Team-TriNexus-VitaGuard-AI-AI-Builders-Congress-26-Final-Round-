import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  Plus,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import API, { getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import ClinicalCard from './ui/ClinicalCard';
import StatusBadge from './ui/StatusBadge';
import MedicalButton from './ui/MedicalButton';
import EmptyState from './ui/EmptyState';

function FollowUpRemindersPanel({ onRemindersChanged }) {
  const { lang } = useLanguage();
  const isBn = lang === 'bn';

  const [prefs, setPrefs] = useState(null);
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [category, setCategory] = useState('measurement');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [dueInDays, setDueInDays] = useState(7);

  const browserSupported = typeof window !== 'undefined' && 'Notification' in window;
  const [browserPerm, setBrowserPerm] = useState(
    browserSupported ? window.Notification.permission : 'unsupported'
  );

  const fireBrowserAlerts = (dueList, currentPrefs) => {
    if (!browserSupported || !currentPrefs?.browser_notifications_enabled) return;
    if (window.Notification.permission !== 'granted') return;
    for (const item of dueList || []) {
      try {
        new window.Notification(`CareNexa AI · ${item.title}`, { body: item.body });
      } catch {
        // Ignore if browser restricts background notification constructor
      }
    }
  };

  const fetchReminders = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await API.get('/api/patient/reminders', { params: { lang } });
      setPrefs(res.data?.preferences || null);
      setReminders(res.data?.reminders || []);
      if (res.data?.newly_due?.length) {
        fireBrowserAlerts(res.data.newly_due, res.data.preferences);
      }
      if (onRemindersChanged) onRemindersChanged(res.data);
    } catch (err) {
      setError(getApiError(err, isBn ? 'রিমাইন্ডার লোড করা যায়নি।' : 'Could not load reminders.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReminders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const handleToggleConsent = async (nextOptIn) => {
    setSavingPrefs(true);
    setError('');
    setNotice('');
    try {
      const res = await API.put('/api/patient/reminders/preferences', {
        opted_in: nextOptIn,
        browser_notifications_enabled: nextOptIn ? Boolean(prefs?.browser_notifications_enabled) : false,
        measurement_reminders: prefs?.measurement_reminders ?? true,
        appointment_reminders: prefs?.appointment_reminders ?? true,
        education_reminders: prefs?.education_reminders ?? true,
        recheck_interval_days: prefs?.recheck_interval_days ?? 30,
      });
      setPrefs(res.data);
      setNotice(
        nextOptIn
          ? isBn
            ? 'রিমাইন্ডার সম্মতি সক্রিয় হয়েছে। এখন আপনি পরিমাপ, অ্যাপয়েন্টমেন্ট ও শিক্ষামূলক রিমাইন্ডার সেট করতে পারবেন।'
            : 'Reminder consent enabled. You can now schedule measurement, appointment, and educational reminders.'
          : isBn
          ? 'সম্মতি প্রত্যাহার করা হয়েছে এবং ভবিষ্যতের অপেক্ষমাণ রিমাইন্ডারগুলো বাতিল করা হয়েছে।'
          : 'Reminder consent revoked and pending scheduled reminders were cancelled.'
      );
      await fetchReminders();
    } catch (err) {
      setError(getApiError(err, isBn ? 'সেটিংস সংরক্ষণ করা যায়নি।' : 'Could not save preferences.'));
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleRequestBrowserPermission = async () => {
    if (!browserSupported) return;
    try {
      const result = await window.Notification.requestPermission();
      setBrowserPerm(result);
      if (result === 'granted' && prefs?.opted_in) {
        const res = await API.put('/api/patient/reminders/preferences', {
          opted_in: true,
          browser_notifications_enabled: true,
        });
        setPrefs(res.data);
        setNotice(isBn ? 'ব্রাউজার নোটিফিকেশন চালু হয়েছে।' : 'Browser notifications enabled.');
      }
    } catch {
      setError(isBn ? 'ব্রাউজার নোটিফিকেশন অনুমতি পাওয়া যায়নি।' : 'Could not request browser notification permission.');
    }
  };

  const handleIntervalChange = async (days) => {
    if (!prefs?.opted_in) return;
    try {
      const res = await API.put('/api/patient/reminders/preferences', {
        opted_in: true,
        recheck_interval_days: Number(days),
      });
      setPrefs(res.data);
    } catch {
      // ignore
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      await API.post(
        '/api/patient/reminders',
        {
          category,
          title_en: title.trim(),
          title_bn: title.trim(),
          body_en: body.trim() || (isBn ? 'নির্ধারিত স্বাস্থ্য প্রস্তুতি কাজটি সম্পন্ন করুন।' : 'Complete your scheduled health preparation step.'),
          body_bn: body.trim() || 'নির্ধারিত স্বাস্থ্য প্রস্তুতি কাজটি সম্পন্ন করুন।',
          due_in_days: Number(dueInDays),
          link: category === 'appointment' ? '/dashboard?section=appointments' : category === 'education' ? '/knowledge' : '/bangladesh',
        },
        { params: { lang } }
      );
      setTitle('');
      setBody('');
      setNotice(isBn ? 'নতুন রিমাইন্ডার নির্ধারিত হয়েছে।' : 'Reminder scheduled successfully.');
      await fetchReminders();
    } catch (err) {
      setError(getApiError(err, isBn ? 'রিমাইন্ডার যোগ করা যায়নি।' : 'Could not create reminder.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatus = async (id, status) => {
    setError('');
    try {
      await API.patch(`/api/patient/reminders/${id}`, { status }, { params: { lang } });
      await fetchReminders();
    } catch (err) {
      setError(getApiError(err, isBn ? 'রিমাইন্ডার আপডেট হয়নি।' : 'Failed to update reminder.'));
    }
  };

  const handleDownloadIcs = async (id) => {
    try {
      const res = await API.get(`/api/patient/reminders/${id}/ics`, {
        params: { lang },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `carenexa-reminder-${id}.ics`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(getApiError(err, isBn ? 'ক্যালেন্ডার ফাইল ডাউনলোড করা যায়নি।' : 'Could not download calendar file.'));
    }
  };

  const statusTone = (st) => {
    if (st === 'completed') return 'low';
    if (st === 'cancelled') return 'neutral';
    if (st === 'notified') return 'moderate';
    return 'info';
  };

  return (
    <ClinicalCard
      accent="teal"
      title={isBn ? 'সম্মতি-ভিত্তিক ফলো-আপ ও রিমাইন্ডার' : 'Consent-Based Automated Follow-Up & Reminders'}
      subtitle={
        isBn
          ? 'অ্যাপের ভেতরে, ব্রাউজার নোটিফিকেশন ও অফলাইন ক্যালেন্ডার (.ics) — কোনো অননুমোদিত SMS বা ইমেইল নয়'
          : 'In-app, optional browser notifications, and offline .ics calendar files — never unauthorized SMS or email'
      }
      icon={Bell}
    >
      <div className="space-y-5">
        {notice && (
          <div className="rounded-xl bg-[#F0FDFA] border border-[#99E2D8] p-3 text-xs font-semibold text-[#0F766E]">
            {notice}
          </div>
        )}
        {error && (
          <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
            {error}
          </div>
        )}

        {/* Consent & Preference Control Panel */}
        <div className="rounded-2xl bg-[#F8FBFA] border border-[#DCE7E5] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-[#102A43] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                <span>
                  {prefs?.opted_in
                    ? isBn ? 'রিমাইন্ডার সম্মতি সক্রিয় আছে' : 'Reminder Consent Active'
                    : isBn ? 'রিমাইন্ডার বন্ধ আছে (সম্মতি প্রয়োজন)' : 'Reminders Disabled (Explicit Consent Required)'}
                </span>
              </p>
              <p className="text-xs text-[#486581]">
                {isBn
                  ? 'আপনার সম্মতি ছাড়া কোনো ব্যক্তিগত ফলো-আপ বা পরিমাপ রিমাইন্ডার সেভ বা চালানো হয় না। যেকোনো সময় বন্ধ করতে পারবেন।'
                  : 'No personal follow-up reminders are stored or dispatched without your opt-in. Revoking cancels pending reminders immediately.'}
              </p>
            </div>

            {prefs?.opted_in ? (
              <MedicalButton
                variant="outline"
                size="sm"
                loading={savingPrefs}
                onClick={() => handleToggleConsent(false)}
                leftIcon={<BellOff className="w-3.5 h-3.5" />}
              >
                {isBn ? 'সম্মতি প্রত্যাহার ও বন্ধ করুন' : 'Revoke & Pause All'}
              </MedicalButton>
            ) : (
              <MedicalButton
                variant="primary"
                size="sm"
                loading={savingPrefs}
                onClick={() => handleToggleConsent(true)}
                leftIcon={<Bell className="w-3.5 h-3.5" />}
              >
                {isBn ? 'সম্মতি দিয়ে রিমাইন্ডার চালু করুন' : 'Opt In to Reminders'}
              </MedicalButton>
            )}
          </div>

          {prefs?.opted_in && (
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E2ECEA] text-xs">
              <label className="flex items-center gap-2 font-semibold text-[#334E68]">
                <span>{isBn ? 'নিয়মিত পরিমাপের ব্যবধান:' : 'Routine re-check interval:'}</span>
                <select
                  value={prefs.recheck_interval_days || 30}
                  onChange={(e) => handleIntervalChange(e.target.value)}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-bold text-[#102A43]"
                >
                  <option value={7}>{isBn ? '৭ দিন' : '7 days'}</option>
                  <option value={14}>{isBn ? '১৪ দিন' : '14 days'}</option>
                  <option value={30}>{isBn ? '৩০ দিন' : '30 days'}</option>
                  <option value={90}>{isBn ? '৯০ দিন' : '90 days'}</option>
                </select>
              </label>

              {browserSupported && (
                <button
                  type="button"
                  onClick={handleRequestBrowserPermission}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#B2E5DD] text-[#0F766E] font-bold hover:bg-[#F0FDFA] cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {browserPerm === 'granted' && prefs.browser_notifications_enabled
                      ? isBn ? 'ব্রাউজার অ্যালার্ট সক্রিয়' : 'Browser Alerts Active'
                      : isBn ? 'ব্রাউজার নোটিফিকেশন চালু করুন' : 'Enable Browser Alerts'}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Manual Reminder Creator (only when opted in) */}
        {prefs?.opted_in && (
          <form onSubmit={handleCreate} className="rounded-2xl border border-[#DCE7E5] bg-white p-4 space-y-3">
            <p className="text-xs font-extrabold text-[#102A43] flex items-center gap-1.5">
              <CalendarPlus className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
              <span>{isBn ? 'নতুন ব্যক্তিগত রিমাইন্ডার যোগ করুন' : 'Schedule a Personal Reminder'}</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="rem-cat" className="block text-[11px] font-bold text-[#334E68] mb-1">
                  {isBn ? 'ধরন' : 'Category'}
                </label>
                <select
                  id="rem-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
                >
                  <option value="measurement">{isBn ? 'রক্তচাপ / ওজন পরিমাপ' : 'Measurement Check'}</option>
                  <option value="appointment">{isBn ? 'ডাক্তার অ্যাপয়েন্টমেন্ট' : 'Doctor Appointment'}</option>
                  <option value="education">{isBn ? 'স্বাস্থ্য শিক্ষা পাঠ' : 'Educational Reading'}</option>
                  <option value="clinician_followup">{isBn ? 'ল্যাব ফলো-আপ' : 'Clinician Follow-Up'}</option>
                </select>
              </div>
              <div>
                <label htmlFor="rem-title" className="block text-[11px] font-bold text-[#334E68] mb-1">
                  {isBn ? 'শিরোনাম *' : 'Title *'}
                </label>
                <input
                  id="rem-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={isBn ? 'যেমন: সকালের প্রেশার মেপে লেখা' : 'e.g. Log resting morning BP'}
                  className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label htmlFor="rem-days" className="block text-[11px] font-bold text-[#334E68] mb-1">
                  {isBn ? 'কত দিন পর?' : 'Due in (days)'}
                </label>
                <input
                  id="rem-days"
                  type="number"
                  min={0}
                  max={365}
                  value={dueInDays}
                  onChange={(e) => setDueInDays(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={isBn ? 'সংক্ষিপ্ত নোট (ঐচ্ছিক)' : 'Optional note (no private secrets)'}
                className="flex-1 rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs"
              />
              <MedicalButton
                type="submit"
                variant="secondary"
                size="sm"
                loading={submitting}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                {isBn ? 'রিমাইন্ডার সেভ করুন' : 'Add Reminder'}
              </MedicalButton>
            </div>
          </form>
        )}

        {/* Reminder History & Status */}
        {loading ? (
          <div className="h-24 rounded-2xl bg-slate-100 animate-pulse" aria-busy="true" />
        ) : reminders.length === 0 ? (
          <EmptyState
            icon={Clock}
            title={isBn ? 'কোনো রিমাইন্ডার নেই' : 'No Reminders Scheduled'}
            description={
              prefs?.opted_in
                ? isBn
                  ? 'নতুন রিমাইন্ডার যোগ করুন অথবা বাংলাদেশ স্ক্রিনিং করলে ফলো-আপ রিমাইন্ডার স্বয়ংক্রিয়ভাবে যুক্ত হবে।'
                  : 'Add a reminder above, or run a Bangladesh screening to schedule a follow-up automatically.'
                : isBn
                ? 'রিমাইন্ডার ব্যবহার করতে ওপরে সম্মতি দিয়ে চালু করুন।'
                : 'Opt in above to schedule and track health preparation reminders.'
            }
          />
        ) : (
          <ul className="space-y-2.5">
            {reminders.map((rem) => (
              <li
                key={rem.id}
                className="rounded-2xl border border-[#DCE7E5] bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={statusTone(rem.status)} size="sm" label={rem.status} />
                    <span className="text-[11px] font-semibold text-[#486581]">{rem.category}</span>
                    {rem.due_at && (
                      <span className="text-[11px] font-mono text-[#64748B]">
                        {new Date(rem.due_at).toLocaleDateString(isBn ? 'bn-BD' : 'en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-[#102A43]">{rem.title}</p>
                  <p className="text-xs text-[#486581]">{rem.body}</p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {rem.status !== 'completed' && rem.status !== 'cancelled' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStatus(rem.id, 'completed')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E6F6F4] hover:bg-[#CCFBF1] text-[#0F766E] text-xs font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isBn ? 'সম্পন্ন' : 'Done'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadIcs(rem.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#CBD5E1] hover:border-[#0F766E] text-[#334E68] text-xs font-semibold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>.ics</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatus(rem.id, 'cancelled')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isBn ? 'বাতিল' : 'Cancel'}</span>
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </ClinicalCard>
  );
}

export default FollowUpRemindersPanel;
