import { readFileSync } from "node:fs";

const well = "--amb-albedo: match(var(--gray-1)); --amb-thickness: -2;";
const on = "--amb-albedo: match(var(--accent-9));";
const knob = "--amb-albedo: match(#fff);";

/* Radix draws half of its parts on ::before and ::after, over an element of the same size. */
export default {
  raised: [".rt-Card", ".rt-BaseButton", ".rt-SelectTrigger", ".rt-SelectContent"],
  sunk: [".rt-SliderTrack", ".rt-SliderRange", ".rt-SegmentedControlRoot", ".rt-TextFieldRoot", ".rt-ProgressRoot", ".rt-ProgressIndicator"],
  curved: [".rt-BaseButton"],
  scene: '.radix-themes[data-is-root-theme="true"]',
  /* Menus and dialogs are drawn at the end of <body>, in a theme of their own. */
  scope: ['.radix-themes[data-is-root-theme="false"]'],
  drawn: [
    { on: ".rt-SwitchRoot::before", css: well },
    { on: ".rt-SwitchRoot[data-state=checked]::before", css: `${on} --amb-thickness: -2;` },
    { on: ".rt-SwitchThumb", shape: "dome", css: `${knob} --amb-thickness: 3;` },
    { on: ".rt-SliderThumb::after", shape: "dome", css: `${knob} --amb-thickness: 4;` },
    { on: ".rt-SegmentedControlIndicator::before", css: "--amb-albedo: match(var(--gray-5)); --amb-thickness: 2.5; --amb-fillet: 1;" },
    { on: ":is(.rt-BaseCheckboxRoot, .rt-BaseRadioRoot)::before", css: well },
    { on: ":is(.rt-BaseCheckboxRoot, .rt-BaseRadioRoot)[data-state=checked]::before", css: `${on} --amb-thickness: -1.5;` },
  ],
  theme: readFileSync(new URL("theme.css", import.meta.url), "utf8"),
};
