import { Head } from "./Head";
/* Half plain, half lit: screenshots of the two pages in compare/. */
import daisyui from "./assets/compare-daisyui.jpg";
import radix from "./assets/compare-radix.jpg";

const SYSTEMS = [
  { name: "daisyUI", id: "daisyui", shot: daisyui, height: 672 },
  { name: "Radix Themes", id: "radix-themes", shot: radix, height: 599 },
];

/** What light does for a design system that is already there. */
export function Compare() {
  return (
    <section id="compare">
      <Head title="Light the system you have">
        Your design system can keep its HTML, sizes and colours. One more stylesheet swaps its painted highlights for a lamp.
      </Head>
      <div className="systems">
        {SYSTEMS.map(({ name, id, shot, height }) => (
          <a key={id} href={`/compare/#${id}`}>
            <img src={shot} alt={`A dark page made with ${name}: the left half plain, the right half lit`} width={1596} height={height} loading="lazy" />
            <span className="more">Compare {name}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
