'use client';

import Image from 'next/image';
import {
  claytonAndFulcrumBio,
  claytonAndFulcrumPress,
} from '@/data/claytonAndFulcrumData';

export default function ClaytonAndFulcrumProfile() {
  return (
    <div className="space-y-6">
      {/* Duo Bio */}
      <div className="theme-card-glass rounded-2xl p-5 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <div>
            <h3 className="text-2xl font-bold theme-heading tracking-tight">
              About Clayton &amp; Fulcrum
            </h3>
            <p className="text-sm theme-muted mt-1">
              Philadelphia breakbeat funk, nu jazz, and nu soul duo — est. 2002
            </p>
          </div>
          <div className="relative w-44 h-14 rounded-lg overflow-hidden bg-slate-900 shrink-0">
            <Image
              src="/images/pages/clayton-and-fulcrum/logo-white.jpg"
              alt="Clayton & Fulcrum 3D sculpted wordmark"
              fill
              sizes="176px"
              className="object-cover"
            />
          </div>
        </div>

        <div className="space-y-4 text-sm sm:text-base theme-body leading-relaxed">
          {claytonAndFulcrumBio.intro.map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}
        </div>

        {/* Individual Member Bios */}
        <div className="grid md:grid-cols-2 gap-6 pt-4 border-t border-slate-200/80 dark:border-slate-800">
          {claytonAndFulcrumBio.members.map((member) => (
            <div
              key={member.name}
              className="theme-card-subtle rounded-2xl p-5 border border-slate-200/80 dark:border-white/10 space-y-4"
            >
              <div className="flex items-center gap-4">
                <div className="relative w-20 h-24 rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-slate-200/70 dark:border-white/10">
                  <Image
                    src={member.portrait}
                    alt={member.alt}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </div>
                <h4 className="text-lg font-bold theme-heading leading-tight">
                  {member.name}
                </h4>
              </div>
              <div className="space-y-3 text-xs sm:text-sm theme-body leading-relaxed">
                {member.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Archival Press */}
      <div className="theme-card-glass rounded-2xl p-5 sm:p-8 space-y-6">
        <div className="pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <h3 className="text-2xl font-bold theme-heading tracking-tight">
            Press Archive
          </h3>
          <p className="text-sm theme-muted mt-1">
            Selected press coverage from the original Clayton &amp; Fulcrum site
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {claytonAndFulcrumPress.map((article) => (
            <article
              key={article.id}
              className="theme-card-subtle rounded-2xl p-5 border border-slate-200/80 dark:border-white/10 space-y-3"
            >
              <div>
                <p className="text-xs font-mono theme-muted">
                  {article.publication} • {article.date}
                </p>
                <h4 className="text-lg font-bold theme-heading mt-1 leading-snug">
                  {article.headline}
                </h4>
                <p className="text-xs theme-muted mt-0.5">By {article.author}</p>
              </div>
              <div className="space-y-2.5 text-xs sm:text-sm theme-body leading-relaxed">
                {article.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Production Credits */}
      <div className="theme-card-glass rounded-2xl p-5 sm:p-8 space-y-3">
        <h4 className="text-lg font-bold theme-heading">
          Production &amp; Album Credits
        </h4>
        <ul className="space-y-1.5 text-xs sm:text-sm theme-body list-disc list-inside">
          {claytonAndFulcrumBio.credits.map((credit, idx) => (
            <li key={idx}>{credit}</li>
          ))}
        </ul>
        <p className="text-xs theme-muted pt-3 border-t border-slate-200/80 dark:border-slate-800 leading-relaxed">
          {claytonAndFulcrumBio.copyright}
        </p>
      </div>
    </div>
  );
}
