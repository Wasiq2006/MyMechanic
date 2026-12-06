"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useAppContext } from "@/components/AppContext";
import {
  BookingSheet,
  ShopsSheet,
  SosSheet,
} from "@/components/BottomSheets";
import { MyMechanicLogo } from "@/components/MyMechanicLogo";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { isDark, toggleTheme, openSosSheet, toast } = useAppContext();

  const isHome = pathname === "/";
  const isServices = pathname === "/services";
  const isCamera = pathname === "/camera";

  return (
    <div className="relative w-full max-w-[440px] h-dvh sm:h-[calc(100dvh-3rem)] sm:max-h-[900px] bg-[#F8FAFC] dark:bg-navy-950 sm:rounded-[38px] sm:border-[8px] sm:border-slate-900 dark:sm:border-navy-800 shadow-phone overflow-hidden flex flex-col transition-colors duration-200">
      {/* Semantic Top App Bar */}
      <header className="bg-white dark:bg-navy-900 px-4 py-2 border-b border-slate-200 dark:border-navy-800 flex items-center justify-between shrink-0 z-10 transition-colors duration-200">
        <Link
          href="/"
          className="min-h-[48px] flex items-center rounded-xl pr-1"
          aria-label="MYMECHANIC Home"
        >
          <MyMechanicLogo />
        </Link>

        <div className="flex items-center gap-1.5">
          {/* Accessible Light/Dark Theme Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={isDark}
            aria-label="Toggle dark mode"
            onClick={toggleTheme}
            className="min-w-[56px] h-12 px-1 bg-transparent flex items-center justify-center rounded-full transition-opacity hover:opacity-90"
          >
            <span className="sr-only">Toggle Dark Mode</span>
            <span
              className="relative w-12 h-7 rounded-full bg-slate-200 dark:bg-navy-800 flex items-center p-1 transition-colors duration-200"
              aria-hidden="true"
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-sm flex items-center justify-center transform translate-x-0 dark:translate-x-5 transition-transform duration-200">
                <svg
                  className="w-3.5 h-3.5 text-amber-500 block dark:hidden"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z"
                    clipRule="evenodd"
                  />
                </svg>
                <svg
                  className="w-3 h-3 text-navy-950 hidden dark:block"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                </svg>
              </span>
            </span>
          </button>

          {/* Emergency SOS Button */}
          <button
            type="button"
            onClick={openSosSheet}
            className="min-h-[48px] px-3.5 rounded-xl bg-racing-600 hover:bg-racing-700 active:scale-95 text-white font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors"
            aria-label="Emergency SOS Roadside Assistance"
          >
            <svg
              className="w-4 h-4 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.4}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <span>Emergency</span>
          </button>
        </div>
      </header>

      {/* Scrollable Main Content */}
      <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar px-4 pt-5 pb-28">
        <div key={pathname} className="page-enter">
          {children}
        </div>
        <footer className="mt-10 border-t border-slate-200 dark:border-navy-800 pt-5 pb-3 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">
                MyMechanic
              </p>
              <p className="mt-1">Vehicle inspections and repair estimates.</p>
            </div>
            <nav aria-label="Footer" className="flex flex-col items-end gap-2">
              <Link
                href="/services"
                className="hover:text-racing-700 dark:hover:text-racing-500 transition-colors duration-200 ease-workshop"
              >
                Services
              </Link>
              <Link
                href="/camera"
                className="hover:text-racing-700 dark:hover:text-racing-500 transition-colors duration-200 ease-workshop"
              >
                Start inspection
              </Link>
            </nav>
          </div>
          <p className="mt-4 text-[11px]">
            MyMechanic. Repair ranges are estimates.
          </p>
        </footer>
      </main>

      {/* Thumb-Zone Bottom Navigation Bar */}
      <nav
        aria-label="Primary Bottom Navigation"
        className="bg-white dark:bg-navy-900 border-t border-slate-200 dark:border-navy-800 px-6 pt-1.5 pb-2.5 flex items-center justify-around relative shrink-0 z-20 transition-colors duration-200"
      >
        <Link
          href="/"
          aria-current={isHome ? "page" : undefined}
          className={`min-w-[72px] min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors ${
            isHome
              ? "text-racing-700 dark:text-racing-500"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <svg
            className="w-6 h-6"
            fill="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
          </svg>
          <span className="text-[11px] font-bold">Home</span>
        </Link>

        <Link
          href="/camera"
          aria-current={isCamera ? "page" : undefined}
          className={`min-w-[72px] min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors ${
            isCamera
              ? "text-racing-700 dark:text-racing-500"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
              />
              <circle cx="12" cy="13" r="3" />
            </svg>
          <span className="text-[11px] font-bold">Scan</span>
        </Link>

        <Link
          href="/services"
          aria-current={isServices ? "page" : undefined}
          className={`min-w-[72px] min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors ${
            isServices
              ? "text-racing-700 dark:text-racing-500"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <svg
            className="w-6 h-6"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
            />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <span className="text-[11px] font-bold">Services</span>
        </Link>
      </nav>

      {/* Bottom Sheets & Toast */}
      <BookingSheet />
      <SosSheet />
      <ShopsSheet />

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed sm:absolute bottom-24 left-4 right-4 z-50 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold px-4 py-3.5 rounded-2xl shadow-lg text-center"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}
