import React, { useState } from 'react';
import { useApp, isCustom } from '../store.jsx';
import { Icon, Sheet } from '../ui.jsx';
import { num, pick } from '../i18n.js';
import { ymd } from '../schedule.js';
import { rotationFor } from '../coach.js';
import { planTitle } from './Plan.jsx';

// The day a workout belongs to: the day it was finished (as the calendar tick), else the day it started
export const dayOf = (s) => ymd(new Date(s.finished_at || s.started_at));

// Workouts of one day: finished ones, and unfinished ones that saved at least one set (those sets still count
// for the 48 h muscle rest and for the next weights, so they must be visible to be deleted).
export function sessionsOn(key, sessions, logs) {
  return sessions.filter((s) => s && dayOf(s) === key && (s.finished_at || logs.some((l) => l.session_id === s.id)))
    .sort((a, b) => new Date(a.started_at) - new Date(b.started_at));
}

// Which Home section a plan belongs to: My Own lists, the guided rotation (As per standard), else On Focus
const kindOf = (pid, rotation) => (isCustom(pid) ? 'own' : ['A', 'B', 'C'].includes(pid) || rotation.includes(pid) ? 'std' : 'focus');

// Plan calendar > tap a day: what was done that day, grouped per workout, with Delete for a whole workout or one exercise
export default function DayHistory({ date }) {
  const { t, lang, sessions, logs, exById, cat, split, month, deleteSession, deleteExercise, reload } = useApp();
  const [ask, setAsk] = useState(null); // { sid, exId? }
  const [busy, setBusy] = useState(false); const [fail, setFail] = useState(false);
  const key = ymd(date);
  const list = sessionsOn(key, sessions, logs);
  const rotation = rotationFor(split, month.days);
  const loc = lang === 'bn' ? 'bn-IN' : 'en-IN';
  const time = (d) => { const x = new Date(d); return num(x.getHours(), lang) + ':' + num(String(x.getMinutes()).padStart(2, '0'), lang); };
  const setTxt = (e, l) => (e?.type === 'weight' || e?.type === 'assist' ? `${num(Number(l.weight_kg) || 0, lang)}×${num(l.reps, lang)}` : e?.type === 'cardio' ? `${num(l.reps, lang)} ${t('min')}` : e?.type === 'time' ? `${num(l.reps, lang)} ${t('sec')}` : num(l.reps, lang));

  const doDelete = async () => {
    setBusy(true); setFail(false);
    try { if (ask.exId) await deleteExercise(ask.sid, ask.exId); else await deleteSession(ask.sid); setAsk(null); }
    catch { setFail(true); reload(); } // show the truth from the DB again
    finally { setBusy(false); }
  };
  const askSess = ask && sessions.find((s) => s.id === ask.sid);
  const askName = ask?.exId ? pick(exById[ask.exId]?.name, lang) : askSess && (planTitle(cat.plans.find((p) => p.id === askSess.plan_key), t, lang) || askSess.plan_key);

  return (
    <section className="hist">
      <h3>{t('histTitle')} · {date.toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' })}</h3>
      {!list.length && <p className="muted small hist-none">{t('histNone')}</p>}
      {list.map((s) => {
        const sl = logs.filter((l) => l.session_id === s.id && !(l.set_no >= 100));
        const fin = logs.filter((l) => l.session_id === s.id && l.set_no >= 100);
        const byEx = [...new Set(sl.map((l) => l.exercise_id))];
        const plan = cat.plans.find((p) => p.id === s.plan_key);
        const kind = kindOf(s.plan_key, rotation);
        const mins = s.finished_at ? Math.max(1, Math.round((new Date(s.finished_at) - new Date(s.started_at)) / 60000)) : null;
        return (
          <div key={s.id} className="card hist-sess">
            <div className="hist-head">
              <div className="li-main">
                <span className={'hist-kind k-' + kind}>{t('hk_' + kind)}</span>
                <b>{planTitle(plan, t, lang) || s.plan_key}</b>
                <span className="muted tiny">{time(s.started_at)}{mins ? ` · ${num(mins, lang)} ${t('min')}` : ''} · {num(sl.length + fin.length, lang)} {t('totalSets')}{!s.finished_at ? ` · ${t('histOpen')}` : ''}</span>
              </div>
            </div>
            {[...byEx.map((id) => [id, sl.filter((l) => l.exercise_id === id)]), ...(fin.length ? [[fin[0].exercise_id, fin, true]] : [])].map(([id, rows, isFin]) => (
              <div key={id + (isFin ? 'f' : '')} className="hist-ex">
                <div><b>{pick(exById[id]?.name, lang) || id}{isFin ? ` · ${t('histFinisher')}` : ''}</b>
                  <span className="muted small">{rows.sort((a, b) => a.set_no - b.set_no).map((l) => setTxt(exById[id], l)).join('  ·  ')}</span></div>
                {!isFin && <button className="hist-del" onClick={() => { setFail(false); setAsk({ sid: s.id, exId: id }); }} aria-label={t('histDelE')}><Icon n="trash" s={16} /></button>}
              </div>
            ))}
            <button className="hist-del-w" onClick={() => { setFail(false); setAsk({ sid: s.id }); }}><Icon n="trash" s={16} />{t('histDelW')}</button>
          </div>
        );
      })}
      <Sheet open={!!ask} onClose={() => !busy && setAsk(null)}>
        <h3>{(ask?.exId ? t('histQE') : t('histQW')).replace('{x}', askName || '')}</h3>
        <p className="muted small">{t('histSub')}</p>
        {fail && <p className="small bad-txt">{t('delAccFail')}</p>}
        <div className="del-row"><button className="btn btn-ghost" disabled={busy} onClick={() => setAsk(null)}>{t('cancel')}</button><button className="btn btn-danger" disabled={busy} onClick={doDelete}><Icon n="trash" s={16} />{t('delYes')}</button></div>
      </Sheet>
    </section>
  );
}
