import React from 'react';
import { useApp } from '../store.jsx';
import { Icon } from '../ui.jsx';
import { pick } from '../i18n.js';

// "How the app works": short, plain steps. The rules here are the ones the app already follows
// (src/schedule.js, src/order.js, src/progress.js), based on the ACSM position stand on resistance
// training progression (Ratamess et al., Med Sci Sports Exerc 2009;41:687–708).
const L = (en, bn) => ({ en, bn });
const STEPS = [
  ['home', L('Every day', 'প্রতিদিন'), [
    L('Open Home and tap the Recommended tile.', 'হোমে "প্রস্তাবিত" টাইলে চাপুন।'),
    L('You see today\'s full list. Tap an exercise to learn it.', 'আজকের পুরো তালিকা আসবে। কোনো এক্সারসাইজে চাপলে শেখার পেজ খুলবে।'),
    L('Tap Start at the bottom of the list.', 'তালিকার নিচে "শুরু" চাপুন।'),
  ]],
  ['plan', L('4-week plan', '৪ সপ্তাহের প্ল্যান'), [
    L('Weeks 1–2: 2 sets of each exercise, so the body gets used to it.', 'সপ্তাহ ১–২: প্রতিটায় ২ সেট, শরীর যাতে মানিয়ে নেয়।'),
    L('Weeks 3–4: the full sets shown in the list (e.g. 3 × 10–12).', 'সপ্তাহ ৩–৪: তালিকায় যত সেট লেখা, পুরোটা (যেমন ৩ × ১০–১২)।'),
    L('The same muscle rests about 48 hours before its next hard session.', 'একই মাসল পরের ভারী দিনের আগে প্রায় ৪৮ ঘণ্টা বিশ্রাম পায়।'),
  ]],
  ['grip', L('Changing the order', 'ক্রম বদলানো'), [
    L('Hold ⋮ and drag. Green = safe, red = not safe (it moves back).', '⋮ ধরে টানুন। সবুজ = ঠিক, লাল = ঠিক না (আগের জায়গায় ফিরে যায়)।'),
    L('Rules: warm-up first, big exercises before small ones for the same muscle, core near the end.', 'নিয়ম: ওয়ার্ম-আপ আগে, একই মাসলের বড় এক্সারসাইজ ছোটটার আগে, কোর শেষের দিকে।'),
  ]],
  ['chart', L('When the weight goes up', 'ওজন কখন বাড়বে'), [
    L('All sets at the top of the rep range: next time the app adds a little weight.', 'সব সেটে রেপের ওপরের সংখ্যা পারলে: পরের বার অ্যাপ একটু ওজন বাড়াবে।'),
    L('Missed twice: the weight drops about 10%.', 'পরপর দুবার না পারলে: ওজন প্রায় ১০% কমবে।'),
  ]],
  ['clock', L('During the workout', 'ওয়ার্কআউটের সময়'), [
    L('Settings → Workout mode. Manual: tap "Next set" after each set.', 'সেটিংস → ওয়ার্কআউট মোড। ম্যানুয়াল: প্রতি সেটের পর "পরের সেট" চাপুন।'),
    L('Timed: each set runs on a timer, a bell rings, then the next starts.', 'টাইমড: প্রতি সেট টাইমারে চলে, ঘণ্টা বাজে, তারপর পরেরটা নিজে শুরু হয়।'),
  ]],
  ['dumbbell', L('On Focus and Custom', 'অন ফোকাস আর কাস্টম'), [
    L('On Focus: one body area today (e.g. chest). Pick it on Home.', 'অন ফোকাস: আজ শুধু একটা অংশ (যেমন বুক)। হোমে বেছে নিন।'),
    L('Custom: pick your exercises, then the same list page: drag, check, Start.', 'কাস্টম: নিজের এক্সারসাইজ বাছুন, তারপর একই তালিকা পেজ: টানুন, যাচাই, শুরু।'),
  ]],
];

// Short glossary: one plain line per gym word or short form.
const TERMS = [
  ['Rep', L('One full lift: up and down once.', 'একবার পুরো ওঠানো আর নামানো।')],
  ['Set', L('Several reps in a row, then rest. 2 × 12 = 2 sets of 12 reps.', 'একটানা কয়েকটা রেপ, তারপর বিশ্রাম। ২ × ১২ মানে ১২ রেপের ২ সেট।')],
  [L('Rep range', 'রেপ রেঞ্জ'), L('10–12 means at least 10, at most 12.', '১০–১২ মানে কমপক্ষে ১০, বেশি হলে ১২।')],
  [L('Rest', 'বিশ্রাম'), L('The break between two sets, in seconds.', 'দুই সেটের মাঝের বিরতি, সেকেন্ডে।')],
  [L('Warm-up', 'ওয়ার্ম-আপ'), L('Light movement before heavy work, to warm the body.', 'ভারী কাজের আগে হালকা নড়াচড়া, শরীর গরম করতে।')],
  [L('Compound', 'কম্পাউন্ড'), L('Uses several joints and big muscles, e.g. leg press.', 'একসাথে কয়েকটা জয়েন্ট আর বড় মাসল খাটায়, যেমন লেগ প্রেস।')],
  [L('Isolation', 'আইসোলেশন'), L('One joint, one muscle, e.g. leg extension.', 'একটা জয়েন্ট, একটা মাসল, যেমন লেগ এক্সটেনশন।')],
  [L('Core', 'কোর'), L('Muscles around the belly and lower back.', 'পেট আর কোমরের চারপাশের মাসল।')],
  [L('Cardio', 'কার্ডিও'), L('Work for heart and lungs, e.g. walking, cycling.', 'হার্ট আর ফুসফুসের ব্যায়াম, যেমন হাঁটা, সাইকেল।')],
  [L('Finisher', 'ফিনিশার'), L('A short cardio at the end, for extra calories.', 'শেষে ছোট কার্ডিও, বাড়তি ক্যালরি খরচের জন্য।')],
  [L('Progression', 'প্রগ্রেশন'), L('Adding weight or reps slowly over time.', 'ধীরে ধীরে ওজন বা রেপ বাড়ানো।')],
  ['PPL', L('Push (chest, shoulders, triceps), Pull (back, biceps), Legs.', 'পুশ (বুক, কাঁধ, ট্রাইসেপ), পুল (পিঠ, বাইসেপ), লেগস (পা)।')],
  ['1RM', L('The most weight you can lift only once.', 'যে ওজন মাত্র একবার তুলতে পারেন, সেটাই সর্বোচ্চ।')],
  ['RIR', L('Reps in reserve: reps you could still do. RIR 2 = 2 more were possible.', 'সেট শেষে আরও কটা রেপ পারতেন। RIR ২ মানে আরও ২টা পারতেন।')],
  [L('Tempo', 'টেম্পো'), L('Speed of each rep, e.g. 2 seconds down.', 'প্রতি রেপের গতি, যেমন ২ সেকেন্ডে নামানো।')],
];

export default function Guide() {
  const { lang, cat, exById } = useApp();
  const full = ['A', 'B', 'C'].map((id) => cat.plans.find((p) => p.id === id)).filter(Boolean);
  const lifts = (p) => p.items.map((id) => exById[id]).filter((e) => e && e.group !== 'cardio' && e.group !== 'warmup' && e.group !== 'core');
  const [first, ...rest] = STEPS;
  const Sec = ([ic, title, lines]) => (
    <section key={title.en} className="card guide-sec">
      <h3><span className="g-ic"><Icon n={ic} s={18} /></span>{pick(title, lang)}</h3>
      <ul>{lines.map((l) => <li key={l.en}>{pick(l, lang)}</li>)}</ul>
    </section>
  );
  return (
    <div className="page guide">
      <h1>{lang === 'bn' ? 'অ্যাপ কীভাবে চলে' : 'How the app works'}</h1>
      {Sec(first)}
      <section className="card guide-sec">
        <h3><span className="g-ic"><Icon n="bolt" s={18} /></span>{lang === 'bn' ? 'ফুল বডি A, B, C কী' : 'What Full body A, B, C means'}</h3>
        <p className="g-p">{lang === 'bn'
          ? 'তিনটাই পুরো শরীর খাটায়, শুধু মেশিন আলাদা। ব্যায়ামের দিনগুলোতে পালা করে চলে: A, তারপর B, তারপর C, আবার A। এতে সব মাসল সমানভাবে কাজ পায়, একই জায়গায় বেশি চাপ পড়ে না।'
          : 'All three train the whole body, with different machines. They take turns on your workout days: A, then B, then C, then A again. Every muscle gets work and no spot gets overloaded.'}</p>
        <div className="g-abc">{full.map((p) => (
          <div key={p.id}><b>{p.id}</b><span>{lifts(p).slice(0, 4).map((e) => pick(e.name, lang)).join(', ')}</span></div>
        ))}</div>
        <p className="tiny muted">{lang === 'bn' ? 'উদাহরণ: সপ্তাহে ৩ দিন হলে সোম A, বুধ B, শুক্র C; পরের সোমবার আবার A।' : 'Example: 3 days a week = Mon A, Wed B, Fri C; next Monday A again.'}</p>
      </section>
      {rest.map(Sec)}
      <section className="card guide-sec">
        <h3><span className="g-ic"><Icon n="book" s={18} /></span>{lang === 'bn' ? 'শব্দের মানে' : 'Words used'}</h3>
        <dl className="g-terms">{TERMS.map(([k, v]) => (
          <div key={v.en}><dt>{typeof k === 'string' ? k : pick(k, lang)}</dt><dd>{pick(v, lang)}</dd></div>
        ))}</dl>
      </section>
      <p className="tiny muted g-src">{lang === 'bn' ? 'সূত্র: ACSM পজিশন স্ট্যান্ড, রেজিস্ট্যান্স ট্রেনিং (Ratamess ও অন্যান্য, ২০০৯)।' : 'Source: ACSM position stand on resistance training progression (Ratamess et al., 2009).'}</p>
    </div>
  );
}
