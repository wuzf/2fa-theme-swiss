const accents = {
  braun: {
    light: {
      accent: "#c2410c",
      accentHover: "#9a3412",
      accentText: "#ffffff",
      selected: "#ffedd5",
    },
    dark: {
      accent: "#fb923c",
      accentHover: "#fdba74",
      accentText: "#271002",
      selected: "#362010",
    },
  },
  cobalt: {
    light: {
      accent: "#0047ab",
      accentHover: "#003580",
      accentText: "#ffffff",
      selected: "#e0ecff",
    },
    dark: {
      accent: "#7aaeff",
      accentHover: "#9ec3ff",
      accentText: "#081c3a",
      selected: "#172b4d",
    },
  },
  ink: {
    light: {
      accent: "#18181b",
      accentHover: "#27272a",
      accentText: "#ffffff",
      selected: "#e4e4e7",
    },
    dark: {
      accent: "#e4e4e7",
      accentHover: "#fafafa",
      accentText: "#111113",
      selected: "#27272a",
    },
  },
};

/** Colours, zero-radius geometry and fonts for the host's own dialogs, menus
    and toasts, and (through scripts/publicAppearance.js) for the sign-in and
    public OTP pages. Mirrors the --sws-* variables in src/styles/tokens.css. */
export function hostAppearance(settings = {}, dark = false) {
  const palette = accents[settings?.accent] || accents.braun;
  const tone = dark ? palette.dark : palette.light;
  return {
    surface: dark ? "#151618" : "#ffffff",
    subtle: dark ? "#0d0e10" : "#f6f5f2",
    hover: dark ? "#202226" : "#eceae4",
    text: dark ? "#f2f2f0" : "#111111",
    muted: dark ? "#9ca0a8" : "#575653",
    line: dark ? "#2b2e33" : "#d8d6d0",
    stroke: dark ? "#525760" : "#8c8a84",
    ...tone,
    danger: dark ? "#f87171" : "#b91c1c",
    dangerBackground: dark ? "#3b1619" : "#fee2e2",
    dangerFill: dark ? "#f87171" : "#b91c1c",
    dangerFillHover: dark ? "#fca5a5" : "#991b1b",
    dangerText: dark ? "#2a0709" : "#ffffff",
    warning: dark ? "#facc15" : "#854d0e",
    warningBackground: dark ? "#362c0b" : "#fef3c7",
    success: dark ? "#4ade80" : "#166534",
    successBackground: dark ? "#113220" : "#dcfce7",
    radius: 0,
    controlRadius: 0,
    borderWidth: 1,
    shadow: null,
    controlShadow: null,
    fontFamily: [
      "Helvetica Neue",
      "Inter",
      "Arial",
      "Segoe UI",
      "PingFang SC",
      "Hiragino Sans GB",
      "Microsoft YaHei",
      "sans-serif",
    ],
  };
}
