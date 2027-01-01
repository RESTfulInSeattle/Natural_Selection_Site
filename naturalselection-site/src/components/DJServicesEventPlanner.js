'use client';

import { useState } from 'react';
import Link from 'next/link';

const EVENT_PRESETS = {
  wedding: {
    id: 'wedding',
    label: 'Wedding',
    summary:
      'Multi-zone ceremony, cocktail, and reception audio with seamless timeline flow from vows to last dance.',
    leadTime: 'Book 6–12 months out; finalize music & timeline 2–3 weeks before.',
    setupWindow: '90–120 minutes prior to ceremony',
    timeline: [
      { phase: 'Load-in & Soundcheck', detail: 'System tuning, wireless mic checks, and ceremony zone setup (90 min before)' },
      { phase: 'Ceremony Audio', detail: 'Prelude music, lapel mic for officiant/couple, processional & recessional cues' },
      { phase: 'Cocktail Hour', detail: 'Separate audio zone with curated background mix while photos take place' },
      { phase: 'Grand Entrance & Dinner', detail: 'MC introductions, background dining music, and handheld mic for toasts' },
      { phase: 'Formal Dances & Open Floor', detail: 'First dance, parent dances, and high-energy open dancing with lighting' },
      { phase: 'Last Song & Send-Off', detail: 'Final announcement, closing track, and smooth teardown' },
    ],
    checklist: [
      { id: 'wed-date-venue', category: 'Venue & Logistics', text: 'Confirm date, venue address, load-in access, and sound curfew' },
      { id: 'wed-zones', category: 'Audio & Mics', text: 'Map audio zones (ceremony, cocktail hour, reception) and power outlets' },
      { id: 'wed-mics', category: 'Audio & Mics', text: 'Confirm wireless mic needs (lapel for officiant/vows, handheld for toasts)' },
      { id: 'wed-special-songs', category: 'Music Direction', text: 'Select processional, recessional, grand entrance, first dance, and parent dance songs' },
      { id: 'wed-must-play', category: 'Music Direction', text: 'Build Must-Play (10–20 tracks) and Do-Not-Play lists for crowd alignment' },
      { id: 'wed-timeline', category: 'Schedule & MC', text: 'Share run-of-show, pronunciation guide for names, and coordinator contact' },
      { id: 'wed-lighting', category: 'Lighting & Vibe', text: 'Choose dance floor lighting and static or color-changing up-lighting palette' },
      { id: 'wed-weather', category: 'Venue & Logistics', text: 'Plan covered/indoor backup power & shelter for outdoor ceremonies' },
    ],
  },
  corporate: {
    id: 'corporate',
    label: 'Corporate & Gala',
    summary:
      'Polished speech reinforcement, brand-appropriate background sets, and high-energy after-party transitions.',
    leadTime: 'Book 2–6 months out; confirm AV & run-of-show 1–2 weeks before.',
    setupWindow: '90 minutes prior to doors',
    timeline: [
      { phase: 'Load-in & Room Tuning', detail: 'Acoustic calibration for ballroom or conference hall and wireless mic testing' },
      { phase: 'Doors & Networking', detail: 'Upbeat, conversation-friendly background music at controlled volume' },
      { phase: 'Welcome, Keynote & Awards', detail: 'Clean speech audio, walk-up stingers, and cue coordination with event lead' },
      { phase: 'Dinner / Fundraiser Program', detail: 'Dedicated wireless mics for auctioneers, speakers, and sponsor shout-outs' },
      { phase: 'After-Party Set', detail: 'Transition from program to dance floor energy with responsive lighting' },
    ],
    checklist: [
      { id: 'corp-schedule', category: 'Schedule & MC', text: 'Confirm doors, remarks, awards, and hard venue end time' },
      { id: 'corp-mics', category: 'Audio & Mics', text: 'Specify simultaneous wireless mic count (handhelds, lapels, or podium feed)' },
      { id: 'corp-av', category: 'Venue & Logistics', text: 'Coordinate with in-house AV or venue manager on power, staging, and load-in dock' },
      { id: 'corp-brand', category: 'Music Direction', text: 'Define audience demographics, explicit-lyrics policy (clean edits), and vibe' },
      { id: 'corp-stingers', category: 'Music Direction', text: 'Note any walk-up songs, award stingers, or custom announcements' },
      { id: 'corp-lighting', category: 'Lighting & Vibe', text: 'Match up-lighting colors to company brand or gala theme' },
    ],
  },
  private: {
    id: 'private',
    label: 'Private Party & Fundraiser',
    summary:
      'Tailored music programming for birthdays, anniversaries, holiday parties, and community fundraisers.',
    leadTime: 'Book 1–4 months out; share music preferences 1 week before.',
    setupWindow: '60–90 minutes prior to guest arrival',
    timeline: [
      { phase: 'Setup & Soundcheck', detail: 'Speaker placement for even coverage without overpowering seating areas' },
      { phase: 'Guest Arrival & Mingling', detail: 'Warm, inviting mix to set the tone while guests settle in' },
      { phase: 'Toasts / Raffle / Announcements', detail: 'Clear wireless microphone support for hosts and special moments' },
      { phase: 'Peak Party & Dance Floor', detail: 'Multi-decade crowd pleasers blended live to match the room energy' },
    ],
    checklist: [
      { id: 'priv-headcount', category: 'Venue & Logistics', text: 'Estimate guest count, room dimensions, and indoor vs. outdoor space' },
      { id: 'priv-power', category: 'Venue & Logistics', text: 'Confirm dedicated 15A/20A power outlet within 50 ft and parking/load-in' },
      { id: 'priv-genres', category: 'Music Direction', text: 'Pick favorite eras/genres (Disco, 80s, 90s, Top 40, Funk, House, etc.)' },
      { id: 'priv-requests', category: 'Music Direction', text: 'Decide whether open guest requests are welcome and list any Do-Not-Play tracks' },
      { id: 'priv-moments', category: 'Schedule & MC', text: 'Flag any speeches, birthday songs, raffles, or surprise moments' },
      { id: 'priv-lighting', category: 'Lighting & Vibe', text: 'Choose sound-activated dance lighting or ambient up-lighting' },
    ],
  },
  clubFestival: {
    id: 'clubFestival',
    label: 'Nightclub, Race & Festival',
    summary:
      'High-output sound reinforcement, crowd-driving sets, and rugged logistics for lounges, clubs, and outdoor events.',
    leadTime: 'Book 1–6 months out; confirm tech rider & power 2 weeks before.',
    setupWindow: '90–120 minutes prior to event start',
    timeline: [
      { phase: 'Site Survey & Power Check', detail: 'Verify generator/shore power, tent cover, and speaker throw coverage' },
      { phase: 'System Calibration', detail: 'Subwoofer alignment, limiter protection, and zone balance for open-air or club' },
      { phase: 'Warm-Up / Start Line Energy', detail: 'Steady momentum building for arrivals, runners, or early crowd' },
      { phase: 'Peak Set & Finish Line / Headliner', detail: 'High-impact live mixing and crowd engagement through closing' },
    ],
    checklist: [
      { id: 'fest-power', category: 'Venue & Logistics', text: 'Confirm clean power supply (dedicated circuit or inverter generator) and weather canopy' },
      { id: 'fest-coverage', category: 'Audio & Mics', text: 'Identify coverage area (start/finish chute, dance floor, patio) and subwoofer needs' },
      { id: 'fest-permits', category: 'Venue & Logistics', text: 'Verify municipal sound permits, dB limits, and set start/end windows' },
      { id: 'fest-mics', category: 'Audio & Mics', text: 'Confirm wireless mic range for race announcers, hosts, or MCs' },
      { id: 'fest-vibe', category: 'Music Direction', text: 'Align on energy curve, genre focus, and clean/family-friendly edit requirements' },
    ],
  },
};

const CORE_CONSIDERATIONS = [
  {
    title: 'Venue, Power & Acoustics',
    points: [
      'Room size, ceiling height, and reflective surfaces shape speaker placement and DSP tuning.',
      'Dedicated power circuits, elevator/ramp load-in, and outdoor weather cover prevent day-of delays.',
      'Check venue noise ordinances and hard curfews early when building your schedule.',
    ],
  },
  {
    title: 'Audio Zones & Microphones',
    points: [
      'Separate zones (up to 3) keep ceremony, cocktail, and reception transitions effortless.',
      'Simultaneous wireless handheld and lapel mics ensure every toast, vow, and speaker is heard clearly.',
      'Subwoofer reinforcement scales from intimate lounges to full ballrooms and outdoor courses.',
    ],
  },
  {
    title: 'Music Direction & Crowd Flow',
    points: [
      'A focused Must-Play list (10–20 songs) gives clear direction while leaving room to read the crowd.',
      'A Do-Not-Play list is just as valuable—flag tracks, artists, or genres you want skipped.',
      'Consider age ranges, cultural traditions, and whether radio/clean edits are needed.',
    ],
  },
  {
    title: 'Timeline & Coordination',
    points: [
      'Share a simple run-of-show with key cue times (entrances, speeches, special dances, last call).',
      'Designate one point of contact (planner, venue captain, or host) for real-time schedule adjustments.',
      'Allow 60–120 minutes before guests arrive for clean cabling, lighting focus, and soundcheck.',
    ],
  },
];

const QUOTE_INFO_ITEMS = [
  'Event date & approximate start/end times',
  'Venue name, city, and indoor/outdoor setup',
  'Estimated guest count & event type',
  'Number of audio zones & wireless mics needed',
  'Lighting preferences (dance lighting, up-lighting)',
  'Any special moments or must-have musical styles',
];

export default function DJServicesEventPlanner({ onSelectTab }) {
  const [selectedEventType, setSelectedEventType] = useState('wedding');
  const [checkedItems, setCheckedItems] = useState({});
  const [copiedSummary, setCopiedSummary] = useState(false);

  const activePreset = EVENT_PRESETS[selectedEventType] || EVENT_PRESETS.wedding;
  const totalChecklist = activePreset.checklist.length;
  const completedCount = activePreset.checklist.filter((item) => checkedItems[item.id]).length;
  const progressPercent = totalChecklist > 0 ? Math.round((completedCount / totalChecklist) * 100) : 0;

  const toggleItem = (id) => {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetCurrentChecklist = () => {
    setCheckedItems((prev) => {
      const next = { ...prev };
      activePreset.checklist.forEach((item) => {
        delete next[item.id];
      });
      return next;
    });
  };

  const handleCopySummary = async () => {
    const lines = [
      `Natural Selection DJ Event Plan — ${activePreset.label}`,
      `Recommended Lead Time: ${activePreset.leadTime}`,
      `Typical Setup Window: ${activePreset.setupWindow}`,
      '',
      'Checklist Progress:',
      ...activePreset.checklist.map(
        (item) => `[${checkedItems[item.id] ? 'x' : ' '}] (${item.category}) ${item.text}`
      ),
    ];

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(lines.join('\n'));
        setCopiedSummary(true);
        setTimeout(() => setCopiedSummary(false), 2500);
      }
    } catch {
      setCopiedSummary(false);
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Event Type Selector */}
      <div className="theme-card-glass rounded-2xl p-5 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6 pb-4 border-b border-slate-200/80 dark:border-white/10">
          <div>
            <h2 className="text-2xl font-bold theme-heading">Event Planner &amp; Guide</h2>
            <p className="theme-muted text-sm mt-1">
              Everything to consider for a seamless event—tailored checklists, sample timelines, and planning resources.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopySummary}
              className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              {copiedSummary ? '✓ Plan Copied' : 'Copy Plan Summary'}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
              title="Print or Save as PDF"
            >
              Print / Save PDF
            </button>
          </div>
        </div>

        {/* Event Type Selector */}
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-wider theme-muted mb-3">
            1. Choose Your Event Type
          </p>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Event type presets"
          >
            {Object.values(EVENT_PRESETS).map((preset) => {
              const isSelected = preset.id === activePreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedEventType(preset.id)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                    isSelected
                      ? 'brand-pill-active scale-[1.02]'
                      : 'theme-card-subtle theme-body hover:theme-heading'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Preset Overview Banner */}
        <div className="theme-card-subtle rounded-xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <h3 className="text-base font-bold theme-heading mb-1">{activePreset.label} Focus</h3>
            <p className="text-sm theme-body leading-relaxed">{activePreset.summary}</p>
          </div>
          <div className="space-y-2 text-xs sm:text-sm border-t md:border-t-0 md:border-l border-slate-200/80 dark:border-white/10 pt-3 md:pt-0 md:pl-4">
            <div>
              <span className="font-semibold theme-heading block">Recommended Lead Time</span>
              <span className="theme-muted">{activePreset.leadTime}</span>
            </div>
            <div>
              <span className="font-semibold theme-heading block">Typical Setup Window</span>
              <span className="theme-muted">{activePreset.setupWindow}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Checklist & Sample Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Interactive Checklist */}
        <div className="theme-card-glass rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div>
              <h3 className="text-lg font-bold theme-heading">
                {activePreset.label} Planning Checklist
              </h3>
              <p className="text-xs theme-muted mt-0.5">
                Track what you have confirmed before your booking consultation
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="theme-card-subtle theme-heading text-xs font-mono font-semibold px-2.5 py-1 rounded-full">
                {completedCount} / {totalChecklist}
              </span>
              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={resetCurrentChecklist}
                  className="text-xs theme-muted hover:theme-heading underline cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div
            className="w-full h-2 rounded-full bg-slate-900/10 dark:bg-white/10 overflow-hidden mb-4"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${activePreset.label} checklist progress`}
          >
            <div
              className="h-full bg-slate-900 dark:bg-white transition-all duration-300 rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <ul className="space-y-2.5 flex-1">
            {activePreset.checklist.map((item) => {
              const isChecked = Boolean(checkedItems[item.id]);
              return (
                <li key={item.id}>
                  <label className="flex items-start gap-3 p-3 rounded-xl theme-card-subtle cursor-pointer hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleItem(item.id)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-400 accent-slate-900 dark:accent-white cursor-pointer shrink-0"
                    />
                    <span className="text-sm leading-snug">
                      <span className="block text-[11px] font-semibold uppercase tracking-wider theme-muted mb-0.5">
                        {item.category}
                      </span>
                      <span
                        className={
                          isChecked ? 'line-through theme-muted' : 'theme-body'
                        }
                      >
                        {item.text}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Sample Timeline */}
        <div className="theme-card-glass rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="mb-4">
            <h3 className="text-lg font-bold theme-heading">
              Sample {activePreset.label} Run-of-Show
            </h3>
            <p className="text-xs theme-muted mt-0.5">
              A typical audio &amp; music flow we adapt to your exact schedule
            </p>
          </div>

          <ol className="space-y-3 flex-1">
            {activePreset.timeline.map((step, index) => (
              <li
                key={step.phase}
                className="flex items-start gap-3.5 p-3.5 rounded-xl theme-card-subtle"
              >
                <span className="w-6 h-6 rounded-full brand-pill-active text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {index + 1}
                </span>
                <div>
                  <h4 className="text-sm font-bold theme-heading">{step.phase}</h4>
                  <p className="text-xs sm:text-sm theme-muted mt-0.5 leading-relaxed">
                    {step.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Everything to Consider */}
      <div className="theme-card-glass rounded-2xl p-5 sm:p-8">
        <div className="mb-5 pb-4 border-b border-slate-200/80 dark:border-white/10">
          <h3 className="text-xl font-bold theme-heading">Everything to Consider</h3>
          <p className="theme-muted text-sm mt-1">
            Key technical and musical details that make the difference between a good event and an unforgettable one.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {CORE_CONSIDERATIONS.map((pillar) => (
            <div key={pillar.title} className="theme-card-subtle rounded-xl p-5">
              <h4 className="text-base font-bold theme-heading mb-3">{pillar.title}</h4>
              <ul className="space-y-2.5 text-sm theme-body">
                {pillar.points.map((point) => (
                  <li key={point} className="flex items-start">
                    <span className="theme-heading mr-2.5 font-bold" aria-hidden="true">
                      •
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* What to Include in Your Quote + Useful Resources */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Quote Prep */}
        <div className="theme-card-glass rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-lg font-bold theme-heading mb-2">
              What to Have Ready for Your Quote
            </h3>
            <p className="text-sm theme-muted mb-4">
              Don&apos;t worry if every detail isn&apos;t final—sharing even a few of these helps us build an accurate quote quickly:
            </p>
            <ul className="space-y-2 text-sm theme-body mb-6">
              {QUOTE_INFO_ITEMS.map((item) => (
                <li key={item} className="flex items-start">
                  <span className="theme-heading mr-2.5 font-bold" aria-hidden="true">
                    ✓
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <Link
            href="/contact"
            className="inline-flex items-center justify-center brand-btn-glass px-6 py-3 rounded-xl text-sm font-bold w-full sm:w-auto"
          >
            Start Your Quote Request →
          </Link>
        </div>

        {/* Useful Resources */}
        <div className="theme-card-glass rounded-2xl p-5 sm:p-6">
          <h3 className="text-lg font-bold theme-heading mb-2">Useful Planning Resources</h3>
          <p className="text-sm theme-muted mb-4">
            Explore mixes, gear specs, and music discovery tools to dial in your event vibe.
          </p>

          <div className="space-y-3">
            {onSelectTab ? (
              <button
                type="button"
                onClick={() => onSelectTab('sample-mixes')}
                className="w-full text-left p-3.5 rounded-xl theme-card-subtle hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors flex items-center justify-between gap-3 cursor-pointer"
              >
                <div>
                  <span className="block text-sm font-bold theme-heading">Preview Sample DJ Mixes</span>
                  <span className="block text-xs theme-muted">
                    Listen to Disco, 80s, 90s, and Top 40 sets to hear mixing style and transitions
                  </span>
                </div>
                <span className="theme-heading text-sm font-semibold shrink-0" aria-hidden="true">→</span>
              </button>
            ) : (
              <a
                href="#sample-mixes"
                className="w-full text-left p-3.5 rounded-xl theme-card-subtle hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors flex items-center justify-between gap-3"
              >
                <div>
                  <span className="block text-sm font-bold theme-heading">Preview Sample DJ Mixes</span>
                  <span className="block text-xs theme-muted">
                    Listen to Disco, 80s, 90s, and Top 40 sets to hear mixing style and transitions
                  </span>
                </div>
                <span className="theme-heading text-sm font-semibold shrink-0" aria-hidden="true">→</span>
              </a>
            )}

            {onSelectTab ? (
              <button
                type="button"
                onClick={() => onSelectTab('equipment')}
                className="w-full text-left p-3.5 rounded-xl theme-card-subtle hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors flex items-center justify-between gap-3 cursor-pointer"
              >
                <div>
                  <span className="block text-sm font-bold theme-heading">Review Audio &amp; Lighting Equipment</span>
                  <span className="block text-xs theme-muted">
                    See multi-zone audio, wireless microphones, and scalable lighting options
                  </span>
                </div>
                <span className="theme-heading text-sm font-semibold shrink-0" aria-hidden="true">→</span>
              </button>
            ) : (
              <a
                href="#equipment"
                className="w-full text-left p-3.5 rounded-xl theme-card-subtle hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors flex items-center justify-between gap-3"
              >
                <div>
                  <span className="block text-sm font-bold theme-heading">Review Audio &amp; Lighting Equipment</span>
                  <span className="block text-xs theme-muted">
                    See multi-zone audio, wireless microphones, and scalable lighting options
                  </span>
                </div>
                <span className="theme-heading text-sm font-semibold shrink-0" aria-hidden="true">→</span>
              </a>
            )}

            <Link
              href="/dj-tools/dig-this"
              className="w-full text-left p-3.5 rounded-xl theme-card-subtle hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors flex items-center justify-between gap-3"
            >
              <div>
                <span className="block text-sm font-bold theme-heading">Dig This — Music Discovery Tool</span>
                <span className="block text-xs theme-muted">
                  Find fresh song ideas and related tracks for your Must-Play playlist
                </span>
              </div>
              <span className="theme-heading text-sm font-semibold shrink-0" aria-hidden="true">→</span>
            </Link>

            <Link
              href="/acoustics"
              className="w-full text-left p-3.5 rounded-xl theme-card-subtle hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors flex items-center justify-between gap-3"
            >
              <div>
                <span className="block text-sm font-bold theme-heading">Venue &amp; Event Sound Acoustics</span>
                <span className="block text-xs theme-muted">
                  Learn how room acoustics and speaker tuning improve speech clarity and dance floor sound
                </span>
              </div>
              <span className="theme-heading text-sm font-semibold shrink-0" aria-hidden="true">→</span>
            </Link>

            <a
              href="http://yelp.com/biz/natural-selection-seattle"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full text-left p-3.5 rounded-xl theme-card-subtle hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors flex items-center justify-between gap-3"
            >
              <div>
                <span className="block text-sm font-bold theme-heading">Verified Client Reviews on Yelp</span>
                <span className="block text-xs theme-muted">
                  Read real feedback from Seattle couples, event planners, and corporate hosts
                </span>
              </div>
              <span className="theme-heading text-sm font-semibold shrink-0" aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
