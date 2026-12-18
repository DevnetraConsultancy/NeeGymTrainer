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
const kindOf = (pid, rotation) => (pid === 'LOG' ? 'log' : isCustom(pid) ? 'own' : ['A', 'B', 'C'].includes(pid) || rotation.includes(pid) ? 'std' : 'focus');

// Plan calendar > tap a day: what was done that day, grouped per workout, with Delete for a whole workout or one exercise
export default function DayHistory({ date }) {
  const { t, lang, sessions, logs, exById, cat, split, month, deleteSession, deleteExercise, reload, go } = useApp();
  const [ask, setAsk] = useState(null); // { sid, exId? }
  const [busy, setBusy] = useState(false); const [fail, setFail] = useState(false);
  const key = ymd(date);
  const list = sessionsOn(key, sessions, logs);
  const rotation = rotationFor(split, month.days);
  const loc = lang === 'bn' ? 'bn-IN' : 'en-IN';
  const time = (d) => { const x = new Date(d); return num(x.getHours(), lang) + ':' + num(String(x.getMinutes()).padStart(2, '0'), lang); };
  // Time: "2 min 10 s" / "45 s"
  const dur = (sec) => { const m = Math.floor(sec / 60), x = Math.round(sec % 60); return m ? `${num(m, lang)} ${t('min')}${x ? ' ' + num(x, lang) + ' ' + t('sec') : ''}` : `${num(x, lang)} ${t('sec')}`; };
  const isToday = key === ymd(new Date());
  // Timed sets show the real time; body-weight moves show reps only (no "0 kg")
  const setTxt = (e, l) => ((e?.type === 'cardio' || e?.type === 'time') && l.sec != null ? dur(Number(l.sec)) : e?.body ? `${num(l.reps, lang)} ${t('reps')}` : e?.type === 'weight' || e?.type === 'assist' ? `${num(Number(l.weight_kg) || 0, lang)}×${num(l.reps, lang)}` : e?.type === 'cardio' ? `${num(l.reps, lang)} ${t('min')}` : e?.type === 'time' ? `${num(l.reps, lang)} ${t('sec')}` : num(l.reps, lang));

  const doDelete = async () => {
    setBusy(true); setFail(false);
    try { if (ask.exId) await deleteExercise(ask.sid, ask.exId); else await deleteSession(ask.sid); setAsk(null); }
    catch { setFail(true); reload(); } // show the truth from the DB again
    finally { setBusy(false); }
  };
  const askSess = ask && sessions.find((s) => s.id === ask.sid);
  const askName = ask?.exId ? pick(exById[ask.exId]?.name, lang) : askSess && (askSess.plan_key === 'LOG' ? t('ldWorkout') : planTitle(cat.plans.find((p) => p.id === askSess.plan_key), t, lang) || askSess.plan_key);

  return (
    <section className="hist">
      <h3>{t('histTitle')} · {date.toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' })}</h3>
      {!list.length && <p className="muted small hist-none">{t('histNone')}</p>}
      <button className="add-ex ld-open" onClick={() => go('logday/' + key)}><Icon n="plus" s={18} />{t('ldOpen')}</button>
      {list.map((s) => {
        const sl = logs.filter((l) => l.session_id === s.id && !(l.set_no >= 100));
        const fin = logs.filter((l) => l.session_id === s.id && l.set_no >= 100);
        const byEx = [...new Set([...sl].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))).map((l) => l.exercise_id))]; // in the order they were done
        const plan = cat.plans.find((p) => p.id === s.plan_key);
        const kind = kindOf(s.plan_key, rotation);
        const all = [...sl, ...fin];
        const secOf = (rows) => rows.reduce((a, l) => a + (Number(l.sec) || 0), 0);
        // Time on the workout screen if saved; older workouts: start to finish
        const mins = s.state?.logged ? null : s.active_sec ? Math.max(1, Math.round(s.active_sec / 60)) : s.finished_at ? Math.max(1, Math.round((new Date(s.finished_at) - new Date(s.started_at)) / 60000)) : null;
        const total = s.state?.items?.length || plan?.items?.length || 0;
        const st = !s.finished_at ? 'open' : s.status === 'partial' ? 'part' : s.status === 'done' ? 'done' : null;
        const skipped = Array.isArray(s.skipped) ? [...new Set(s.skipped.map((k) => String(k).replace('#fin', '')))].filter((id) => !byEx.includes(id)) : [];
        return (
          <div key={s.id} className="card hist-sess">
            <div className="hist-head">
              <div className="li-main">
                <span className={'hist-kind k-' + kind}>{t('hk_' + kind)}</span>
                <b>{s.plan_key === 'LOG' ? t('ldWorkout') : planTitle(plan, t, lang) || s.plan_key}</b>{s.state?.logged && s.plan_key !== 'LOG' && <span className="muted tiny">{t('ldLogged')}</span>}
                <span className="muted tiny">{[s.state?.logged ? null : time(s.started_at), mins ? `${num(mins, lang)} ${t('min')}` : null, `${num(all.length, lang)} ${t('totalSets')}`].filter(Boolean).join(' · ')}</span>
                {st && <span className={'wk-status ' + (st === 'done' ? 'st-done' : 'st-part')}>{st === 'done' ? t('stDone') : st === 'open' ? t('stOpen') : t('stPart').replace('{n}', num(byEx.length, lang)).replace('{m}', num(Math.max(total, byEx.length), lang))}</span>}
              </div>
            </div>
            {st === 'open' && isToday && <button className="btn btn-primary" onClick={() => go('workout/' + s.plan_key)}><Icon n="play" s={16} />{t('contBtn')}</button>}
            {[...byEx.map((id) => [id, sl.filter((l) => l.exercise_id === id)]), ...(fin.length ? [[fin[0].exercise_id, fin, true]] : [])].map(([id, rows, isFin]) => (
              <div key={id + (isFin ? 'f' : '')} className="hist-ex">
                <div><b>{pick(exById[id]?.name, lang) || id}{isFin ? ` · ${t('histFinisher')}` : ''}</b>
                  <span className="muted small">{rows.sort((a, b) => a.set_no - b.set_no).map((l) => setTxt(exById[id], l)).join('  ·  ')}{secOf(rows) > 0 && !['cardio', 'time'].includes(exById[id]?.type) ? `  ·  ${t('histTime')} ${dur(secOf(rows))}` : ''}</span></div>
                {!isFin && <button className="hist-del" onClick={() => { setFail(false); setAsk({ sid: s.id, exId: id }); }} aria-label={t('histDelE')}><Icon n="trash" s={16} /></button>}
              </div>
            ))}
            {skipped.length > 0 && <p className="muted tiny hist-skip">{t('skipped')}: {skipped.map((id) => pick(exById[id]?.name, lang) || id).join(', ')}</p>}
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
