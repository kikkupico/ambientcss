import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";

/* Client-only: the builder reads its config out of the address bar on the
   first render, so server-rendering it would hydrate against a different
   config than the link asked for. */

export default function KitBuilderPage() {
  return (
    <Layout
      title="Kit Builder (deprecated)"
      description="Build an Ambient CSS control kit by choosing parts, then take the module away."
    >
      <div
        role="note"
        style={{
          margin: "16px auto 0",
          maxWidth: 1100,
          padding: "12px 16px",
          borderRadius: 8,
          border: "1px solid var(--ifm-color-warning-dark)",
          background: "var(--ifm-color-warning-contrast-background)",
          color: "var(--ifm-color-warning-contrast-foreground)"
        }}
      >
        <strong>The Kit Builder is deprecated.</strong> Its successor is{" "}
        <a href="https://ambientcss.com/bake">Bake</a>: choose <em>React + CSS</em> to get
        ready-made controls (panel, card, button, switch, segmented, knob, slider, field,
        LED) with their stylesheet — lighting baked to static CSS, or left dynamic on
        ambient.css. This page still works, and kits written with it keep working with{" "}
        <code>AmbientKitProvider</code>, but it will not get new features.
      </div>
      <BrowserOnly fallback={<div style={{ padding: 48 }}>Loading the kit builder…</div>}>
        {() => {
          const KitBuilder = require("@site/src/components/kit-builder/KitBuilder").default;
          return <KitBuilder />;
        }}
      </BrowserOnly>
    </Layout>
  );
}
