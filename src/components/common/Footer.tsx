import React from 'react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-white/[0.08] bg-[#070B14] px-6 py-4 text-xs text-slate-500">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <div>
          © 2026 SocialPilot AI. All Rights Reserved. · Proprietary Software.
        </div>
        <div className="flex items-center gap-2">
          <span>Developed &amp; Maintained by TheAegisOne</span>
          <span aria-hidden="true">·</span>
          <a
            href="https://github.com/TheAegisOne"
            target="_blank"
            rel="noreferrer"
            className="text-slate-400 hover:text-cyan-400 transition-colors"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
};
