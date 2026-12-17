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
    L("Open Home and tap Today's plan. The app picks it for you: it continues from your last workout, follows your split and skips muscles that worked in the last 2 days.", 'হোমে "আজকের প্ল্যান" চাপুন। অ্যাপ নিজেই বেছে দেয়: শেষ ওয়ার্কআউটের পরেরটা, আপনার দিন/সপ্তাহ অনুযায়ী ভাগ, আর গত ২ দিনে কাজ করা পেশি বাদ।'),
    L('You see today\'s full list. Tap an exercise to learn it.', 'আজকের পুরো তালিকা আসবে। কোনো এক্সারসাইজে চাপলে শেখার পেজ খুলবে।'),
    L('Tap Start at the bottom of the list.', 'তালিকার নিচে "শুরু" চাপুন।'),
  ]],
  ['bolt', L("How Today's plan thinks for you", 'আজকের প্ল্যান কীভাবে আপনার জন্য ঠিক হয়'), [
    L("Only Today's plan is chosen by the app, from your profile and your history. On Focus and Custom are your own choice.", 'শুধু "আজকের প্ল্যান" অ্যাপ বেছে দেয়, আপনার প্রোফাইল আর আগের কাজ দেখে। অন ফোকাস আর কাস্টম আপনার নিজের পছন্দ।'),
    L('Experience (how long you trained regularly): under 6 months = full body, 2 sets of 10–12. 6 months–2 years = 3 sets; Upper / Lower at 4+ days. Over 2 years = up to 4 sets of 6–12; Push / Pull / Legs at 5–6 days.', 'অভিজ্ঞতা (কতদিন নিয়মিত জিম): ৬ মাসের কম = ফুল বডি, ১০–১২ রেপের ২ সেট। ৬ মাস–২ বছর = ৩ সেট; ৪+ দিনে উপর / নিচ। ২ বছরের বেশি = ৬–১২ রেপের ৪ সেট পর্যন্ত; ৫–৬ দিনে পুশ / পুল / লেগস।'),
    L('Under 18: light weights, 10–15 reps, machines first, at most 2–3 sets, full body only. Train with an adult or trainer nearby.', '১৮-র কম: হালকা ওজন, ১০–১৫ রেপ, আগে মেশিন, বড়জোর ২–৩ সেট, শুধু ফুল বডি। পাশে কোনো বড় বা ট্রেনার রাখুন।'),
    L('BMI 30 or more: machines and easy moves for the first 4 weeks, walking or bike, cardio goal 250 min a week.', 'BMI ৩০ বা বেশি: প্রথম ৪ সপ্তাহ মেশিন আর সহজ মুভ, হাঁটা বা সাইকেল, সপ্তাহে ২৫০ মিনিট কার্ডিও।'),
    L('Missed 1–2 days: nothing is lost, the next workout in order comes. Away 8–20 days: weights −10%. Away 3+ weeks: about half the weight and 1 set less for a week, then back up in ~3 workouts.', '১–২ দিন বাদ গেলে: কিছু হারায় না, ক্রমের পরেরটা আসে। ৮–২০ দিন বিরতি: ওজন −১০%। ৩+ সপ্তাহ: এক সপ্তাহ প্রায় অর্ধেক ওজন আর ১ সেট কম, তারপর ~৩ ওয়ার্কআউটে আবার আগের জায়গায়।'),
    L('After each set, tap how it felt. Easy at the top reps = weight up sooner. Hard = same weight. Pain = stop, swap or skip; next time 20% lighter.', 'প্রতি সেটের পর কেমন লাগলো চাপুন। ওপরের রেপে সহজ = ওজন আগে বাড়বে। কঠিন = একই ওজন। ব্যথা = থামুন, বদলান বা বাদ দিন; পরের বার ২০% হালকা।'),
    L('After 12 steady weeks a New lifter is offered the next level.', '১২ সপ্তাহ নিয়মিত করলে "নতুন" থেকে পরের লেভেলে যাওয়ার প্রস্তাব আসে।'),
  ]],
  ['plan', L('Days a week decide the plan', 'সপ্তাহে কদিন, সেটাই প্ল্যান ঠিক করে'), [
    L('2–3 days: full body, a rest day between (never two days in a row). New lifters at 4–6 days: full body 3 days, light cardio between.', '২–৩ দিন: ফুল বডি, মাঝে একদিন বিশ্রাম (পরপর দুদিন কখনো নয়)। নতুনরা ৪–৬ দিন বাছলে: ৩ দিন ফুল বডি, মাঝে হালকা কার্ডিও।'),
    L('4 days: Upper / Lower body. 5–6 days: Push / Pull / Legs (for people who already train).', '৪ দিন: উপর / নিচ ভাগ। ৫–৬ দিন: পুশ / পুল / লেগস (যাঁরা আগে থেকে করছেন)।'),
    L('Never 7 days: after 6 training days in a row the app gives a full rest day, also in Flex mode (ACSM: at most 6 days a week).', '৭ দিন কখনো নয়: টানা ৬ দিন ট্রেনিংয়ের পর অ্যাপ এক দিন পুরো বিশ্রাম দেয়, Flex-এও (ACSM: সপ্তাহে সর্বোচ্চ ৬ দিন)।'),
    L('Every muscle works twice a week and rests about 48 h. If a muscle worked in the last 2 days, Start stays locked and shows when it is free.', 'প্রতিটা মাসল সপ্তাহে ২ বার খাটে, মাঝে প্রায় ৪৮ ঘণ্টা বিশ্রাম। গত ২ দিনে কোনো মাসল খাটলে "শুরু" বন্ধ থাকে, কবে খুলবে লেখা থাকে।'),
    L('Same day, more work: after a workout you may still open On Focus or My Own. Muscles already worked today get more sets only up to 10 hard sets a day (Remmert 2025); the list shows "today 3/10" and greys out lifts with no sets left. Muscles trained yesterday stay locked (48 h).', 'একই দিনে আরও কাজ: ওয়ার্কআউটের পর On Focus বা নিজের লিস্ট খুলতে পারবেন। আজ যে পেশি খেটেছে, সেটা দিনে সর্বোচ্চ ১০টা কঠিন সেট পর্যন্ত পাবে (Remmert 2025)। লিস্টে "আজ ৩/১০" লেখা থাকে, যার সেট বাকি নেই সেটা ধূসর হয়। গতকাল খাটা পেশি বন্ধই থাকে (৪৮ ঘণ্টা)।'),
  ]],
  ['clock', L('4-week plan', '৪ সপ্তাহের প্ল্যান'), [
    L('First 4 weeks: weeks 1–2 have 2 sets of each exercise, so the body gets used to it; weeks 3–4 the full sets (e.g. 3 × 10–12).', 'প্রথম ৪ সপ্তাহ: সপ্তাহ ১–২-এ প্রতিটায় ২ সেট, শরীর যাতে মানিয়ে নেয়; সপ্তাহ ৩–৪-এ পুরো সেট (যেমন ৩ × ১০–১২)।'),
    L('After that: weeks 1–3 full sets, week 4 a light week (fewer sets, same weight) so the body recovers (Bell 2023).', 'তার পরে: সপ্তাহ ১–৩ পুরো সেট, সপ্তাহ ৪ হালকা সপ্তাহ (কম সেট, একই ওজন), যাতে শরীর সেরে ওঠে (Bell 2023)।'),
    L('Beginners, first 2 weeks: harder moves (e.g. hack squat) are swapped for easier ones (e.g. leg press).', 'নতুনদের প্রথম ২ সপ্তাহ: কঠিন মুভ (যেমন হ্যাক স্কোয়াট) বদলে সহজটা (যেমন লেগ প্রেস) দেওয়া হয়।'),
    L('Stop each set when you could still do 2 more good reps. Rest at least 60 s.', 'প্রতি সেটে থামুন যখন আরও ২টা ভালো রেপ পারতেন। বিশ্রাম কমপক্ষে ৬০ সেকেন্ড।'),
  ]],
  ['grip', L('Changing the order', 'ক্রম বদলানো'), [
    L('Hold ⋮ and drag. Green = safe, red = not safe (it moves back).', '⋮ ধরে টানুন। সবুজ = ঠিক, লাল = ঠিক না (আগের জায়গায় ফিরে যায়)।'),
    L('Rules: warm-up first, big exercises before small ones for the same muscle, core near the end.', 'নিয়ম: ওয়ার্ম-আপ আগে, একই মাসলের বড় এক্সারসাইজ ছোটটার আগে, কোর শেষের দিকে।'),
    L('One rule for every list (As per Standard, On Focus, My Own): cardio 5–10 min, then up to 3 free-hand moves that match the day (squat before leg lifts, glute bridge before hip lifts, push-up before presses, Y-T-W before rows, calf raise before calf work, reverse lunge before single-leg lifts), then machines. The app adds them itself.', 'সব তালিকায় একই নিয়ম (স্ট্যান্ডার্ড, অন ফোকাস, মাই ওন): আগে কার্ডিও ৫–১০ মিনিট, তারপর দিনের সাথে মিলিয়ে সর্বোচ্চ ৩টা ফ্রি-হ্যান্ড (পায়ের মেশিনের আগে স্কোয়াট, কোমরের লিফটের আগে গ্লুট ব্রিজ, প্রেসের আগে পুশ-আপ, রো-এর আগে Y-T-W, কাফের আগে কাফ রেইজ, এক পায়ের লিফটের আগে রিভার্স লাঞ্জ), তারপর মেশিন। অ্যাপ নিজেই যোগ করে।'),
    L('At the end: up to 4 stretches for the muscles you worked, 30 s each (each side), about 5 minutes. Mild tightness, never pain (ACSM). Turn it off in Settings.', 'শেষে: আজ যে পেশি খেটেছে তার জন্য সর্বোচ্চ ৪টা স্ট্রেচ, প্রতিটা ৩০ সেকেন্ড (প্রতি পাশে), প্রায় ৫ মিনিট। শুধু হালকা টান, ব্যথা নয় (ACSM)। সেটিংসে বন্ধ করা যায়।'),
  ]],
  ['chart', L('When the weight goes up', 'ওজন কখন বাড়বে'), [
    L('All sets at the top of the rep range, two workouts in a row: the weight goes up, by at most about 10%.', 'পরপর দুই দিন সব সেটে রেপের ওপরের সংখ্যা পারলে: ওজন বাড়বে, বড়জোর প্রায় ১০%।'),
    L('Example: 40 kg, 3 × 12 on Monday and again on Wednesday → Friday 42.5 kg.', 'উদাহরণ: সোম আর বুধ দুদিনই ৪০ কেজিতে ৩ × ১২ → শুক্রবার ৪২.৫ কেজি।'),
    L('Missed twice: the weight drops about 10%.', 'পরপর দুবার না পারলে: ওজন প্রায় ১০% কমবে।'),
  ]],
  ['clock', L('During the workout', 'ওয়ার্কআউটের সময়'), [
    L('Settings → Workout mode. Auto: Start once, then 3-2-1 countdown, the set timer (beeps in the last 3 s), rest and the next set all run by themselves.', 'সেটিংস → ওয়ার্কআউট মোড। অটো: একবার শুরু চাপুন, তারপর ৩-২-১ গোনা, সেটের টাইমার (শেষ ৩ সেকেন্ডে বিপ), বিশ্রাম আর পরের সেট নিজে থেকেই চলে।'),
    L('Manual: the timer shows "Complete" at the end; tap Next to rest (Next works any time). While resting you can fix the reps and say how it felt; the set is saved when the rest ends.', 'ম্যানুয়াল: টাইমার শেষে "শেষ" দেখায়; বিশ্রামে যেতে "পরের" চাপুন (যেকোনো সময় চাপা যায়)। বিশ্রামের সময় রেপ ঠিক করুন আর কেমন লাগল বলুন; বিশ্রাম শেষে সেট সেভ হয়।'),
    L('Cardio: aim for 150 min a week (WHO). Home shows how much you did.', 'কার্ডিও: সপ্তাহে ১৫০ মিনিট লক্ষ্য (WHO)। হোমে কতটা হলো দেখায়।'),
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
  const lifts = (p) => p.items.map((id) => exById[id]).filter((e) => e && e.group !== 'cardio' && e.group !== 'warmup' && e.group !== 'core' && e.group !== 'cooldown');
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
      <p className="tiny muted g-src">{lang === 'bn' ? 'সূত্র: ACSM পজিশন স্ট্যান্ড ২০০৯ ও ২০২৬, ACSM স্থূলতা ২০০৯, NSCA ও AAP কিশোর ট্রেনিং (২০০৯, ২০২০), Bosquet ২০১৩ বিরতি মেটা-অ্যানালাইসিস, WHO ২০২০।' : 'Sources: ACSM position stands 2009 and 2026, ACSM obesity 2009, NSCA and AAP youth training (2009, 2020), Bosquet 2013 detraining meta-analysis, WHO 2020.'}</p>
    </div>
  );
}
