import type { SidebarsConfig } from "@docusaurus/plugin-content-docs";

const sidebars: SidebarsConfig = {
  docs: [
    "intro",
    {
      type: "category",
      label: "Guide",
      items: [
        "guide/getting-started",
        "guide/tailwind-shadcn",
        "guide/design-systems",
        "guide/ai-agents",
        "guide/concept",
        "guide/upgrading-to-v4",
        "guide/demo",
        "guide/contributing"
      ]
    },
    {
      type: "category",
      label: "Examples",
      items: [
        "examples/css-basic",
        "examples/css-tailwind",
        "examples/css-purecss",
        "examples/react-basic",
        "examples/react-tailwind",
        "examples/react-bootstrap"
      ]
    },
    {
      type: "category",
      label: "@ambientcss/css",
      items: [
        "ambient-css/overview",
        "ambient-css/install",
        "ambient-css/usage",
        "ambient-css/scene",
        "ambient-css/global-settings",
        "ambient-css/classes",
        "ambient-css/grounded"
      ]
    },
    {
      type: "category",
      label: "@ambientcss/components",
      items: [
        "ambient-components/overview",
        "ambient-components/install",
        "ambient-components/usage",
        "ambient-components/composing",
        "ambient-components/kits",
        "ambient-components/provider",
        "ambient-components/design-tokens",
        "ambient-components/panel",
        "ambient-components/button",
        "ambient-components/switch",
        "ambient-components/select",
        "ambient-components/knob",
        "ambient-components/slider-fader",
        "ambient-components/examples"
      ]
    }
  ]
};

export default sidebars;
