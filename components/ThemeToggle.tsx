"use client";

import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemeMode } from "@/context/ThemeContext";

interface ThemeToggleProps {
  variant?: "icon" | "segmented";
  className?: string;
  onAction?: () => void;
}

const SEGMENT_OPTIONS: {
  id: ThemeMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "light", label: "Terang", icon: Sun },
  { id: "dark", label: "Gelap", icon: Moon },
  { id: "system", label: "Sistem", icon: Monitor },
];

export function ThemeToggle({ variant = "icon", className = "", onAction }: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();

  if (variant === "segmented") {
    return (
      <div role="group" aria-label="Pilih tema tampilan" className={`grid grid-cols-3 gap-1 p-1 rounded-lg bg-surface-muted ${className}`}>
        {SEGMENT_OPTIONS.map((option) => {
          const active = theme === option.id;
          const Icon = option.icon;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                setTheme(option.id);
                onAction?.();
              }}
              aria-pressed={active}
              className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-[12px] font-medium transition-all cursor-pointer ${
                active ? "bg-surface text-on-surface card-shadow" : "text-on-surface-muted hover:text-on-surface"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const isDark = resolvedTheme === "dark";
  const label = isDark ? "Beralih ke mode terang" : "Beralih ke mode gelap";

  return (
    <button
      type="button"
      onClick={() => {
        toggleTheme();
        onAction?.();
      }}
      aria-label={label}
      title={label}
      className={`relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-border bg-surface text-on-surface-subtle hover:bg-surface-subtle hover:text-on-surface transition-colors cursor-pointer shrink-0 overflow-hidden ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={isDark ? "dark" : "light"}
          initial={{ opacity: 0, rotate: -35, scale: 0.7 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={{ opacity: 0, rotate: 35, scale: 0.7 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          className="flex items-center justify-center"
        >
          {isDark ? <Sun className="w-[18px] h-[18px] text-warning" aria-hidden="true" /> : <Moon className="w-[18px] h-[18px]" aria-hidden="true" />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
