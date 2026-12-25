import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Button, Card, Checkbox, Flex, Heading, IconButton, Progress, RadioGroup, SegmentedControl, Select, Slider, Switch, Text, TextField, Theme } from "@radix-ui/themes";

const START = { on: true, heat: 62, mode: "auto", lights: [80, 45, 20], lit: [true, true, false], name: "Weekday mornings", time: "6:30", days: "work", away: true, quiet: false, floor: true, window: false };
type State = typeof START;

const ROOMS = ["Kitchen", "Study", "Hall"];

/** A Radix Themes page in its `classic` variant. It knows nothing of Ambient CSS. */
function Home() {
  const [state, setState] = useState(START);
  const latest = useRef(state);
  latest.current = state;

  /* The comparison shows two copies, and keeps them in step. */
  const set = (part: Partial<State>) => {
    const next = { ...latest.current, ...part };
    setState(next);
    if (parent !== self) parent.postMessage({ parts: next }, location.origin);
  };
  useEffect(() => {
    const hear = (event: MessageEvent) => {
      if (event.source !== parent || event.origin !== location.origin) return;
      if (event.data?.parts) setState(event.data.parts as State);
      if (typeof event.data?.lamp === "number") document.documentElement.style.setProperty("--lamp-x", String(event.data.lamp));
    };
    addEventListener("message", hear);
    const main = document.querySelector("main")!;
    const size = new ResizeObserver(() => parent !== self && parent.postMessage({ height: main.offsetHeight }, location.origin));
    size.observe(main);
    return () => { removeEventListener("message", hear); size.disconnect(); };
  }, []);

  const degrees = 15 + state.heat / 10;
  const each = <T,>(list: T[], at: number, value: T) => list.map((old, i) => (i === at ? value : old));
  const line = (name: ReactNode, control: ReactNode) => <Text as="label" size="2"><Flex gap="2" align="center">{control}{name}</Flex></Text>;

  return (
    <Theme appearance="dark" accentColor="orange" grayColor="sand" radius="large" panelBackground="solid">
      <main>
        <Card variant="classic" size="3">
          <Flex justify="between" align="center"><Heading size="4">Heating</Heading><Switch variant="classic" size="3" aria-label="Heating" checked={state.on} onCheckedChange={(on) => set({ on })} /></Flex>
          <Flex justify="between" align="center" my="5">
            <IconButton variant="classic" color="gray" size="4" radius="full" aria-label="Cooler" onClick={() => set({ heat: Math.max(0, state.heat - 5) })}><svg viewBox="0 0 24 24"><path d="M5 11h14v2H5z" /></svg></IconButton>
            <Text size="9" weight="medium" className="degrees">{degrees.toFixed(1)}°</Text>
            <IconButton variant="classic" size="4" radius="full" aria-label="Warmer" onClick={() => set({ heat: Math.min(100, state.heat + 5) })}><svg viewBox="0 0 24 24"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z" /></svg></IconButton>
          </Flex>
          <Slider variant="classic" size="3" aria-label="Temperature" value={[state.heat]} onValueChange={([heat = 0]) => set({ heat })} />
          <SegmentedControl.Root variant="classic" value={state.mode} onValueChange={(mode) => set({ mode })} mt="5">
            <SegmentedControl.Item value="auto">Auto</SegmentedControl.Item>
            <SegmentedControl.Item value="heat">Heat</SegmentedControl.Item>
            <SegmentedControl.Item value="cool">Cool</SegmentedControl.Item>
          </SegmentedControl.Root>
          <Flex justify="between" align="center" mt="5"><Text size="2">Warm floor</Text><Switch variant="classic" aria-label="Warm floor" checked={state.floor} onCheckedChange={(floor) => set({ floor })} /></Flex>
          <Flex justify="between" align="center" mt="4"><Text size="2">Open window</Text><Switch variant="classic" aria-label="Open window" checked={state.window} onCheckedChange={(window) => set({ window })} /></Flex>
        </Card>

        <Card variant="classic" size="3">
          <Heading size="4" mb="5">Lights</Heading>
          {ROOMS.map((room, i) => (
            <div key={room} className="room">
              <Flex justify="between" align="center" mb="3"><Text size="2">{room}</Text><Switch variant="classic" aria-label={room} checked={state.lit[i] ?? false} onCheckedChange={(on) => set({ lit: each(state.lit, i, on) })} /></Flex>
              <Slider variant="classic" aria-label={`${room} brightness`} value={[state.lights[i] ?? 0]} onValueChange={([value = 0]) => set({ lights: each(state.lights, i, value) })} />
            </div>
          ))}
          <Flex justify="between" mb="2" mt="5"><Text size="2">Solar battery</Text><Text size="2" color="gray">71%</Text></Flex>
          <Progress variant="classic" size="3" value={71} aria-label="Solar battery" />
        </Card>

        <Card variant="classic" size="3">
          <Heading size="4" mb="5">Schedule</Heading>
          <Flex direction="column" gap="4">
            <TextField.Root variant="classic" size="3" aria-label="Name" value={state.name} onChange={(event) => set({ name: event.target.value })} />
            <Select.Root size="3" value={state.time} onValueChange={(time) => set({ time })}>
              <Select.Trigger variant="classic" aria-label="Start" />
              <Select.Content>{["6:00", "6:30", "7:00", "7:30"].map((time) => <Select.Item key={time} value={time}>{time}</Select.Item>)}</Select.Content>
            </Select.Root>
            <RadioGroup.Root variant="classic" value={state.days} onValueChange={(days) => set({ days })} aria-label="Days">
              <Flex gap="5"><RadioGroup.Item value="work">Weekdays</RadioGroup.Item><RadioGroup.Item value="all">Every day</RadioGroup.Item></Flex>
            </RadioGroup.Root>
            {line("Off when everyone is out", <Checkbox variant="classic" checked={state.away} onCheckedChange={(away) => set({ away: away === true })} />)}
            {line("Quiet at night", <Checkbox variant="classic" checked={state.quiet} onCheckedChange={(quiet) => set({ quiet: quiet === true })} />)}
            <Flex gap="3" justify="end" mt="2"><Button variant="classic" color="gray" size="3">Cancel</Button><Button variant="classic" size="3">Save</Button></Flex>
          </Flex>
        </Card>
      </main>
    </Theme>
  );
}

createRoot(document.getElementById("root")!).render(<Home />);
