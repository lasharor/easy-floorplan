/** "Lock all" (issue #471): nothing moves, everything still selects. */
import { afterEach, describe, expect, it } from "vitest";
import "./editor";
import type { FloorplanCardEditor } from "./editor";

const START = { x: 300, y: 200 };

async function mount(): Promise<FloorplanCardEditor> {
  const host = document.createElement("div");
  host.style.width = "900px";
  document.body.appendChild(host);
  const ed = document.createElement("easy-floorplan-card-editor") as FloorplanCardEditor;
  ed.hass = { states: {}, entities: {} } as unknown as FloorplanCardEditor["hass"];
  ed.setConfig({
    type: "custom:easy-floorplan-card",
    width: 1000,
    height: 600,
    snap: 0,
    floors: [
      {
        id: "f1",
        name: "Floor 1",
        walls: [{ id: "w", x1: 100, y1: 400, x2: 600, y2: 400 }],
        openings: [],
        items: [{ id: "lamp", kind: "light", entity: "light.lamp", ...START }],
        texts: [],
        furniture: [],
        trackers: [],
        areas: [],
      },
    ],
  });
  host.appendChild(ed);
  await ed.updateComplete;
  return ed;
}

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

function floor(ed: FloorplanCardEditor) {
  return (ed as unknown as { _config: { floors: Array<{ items: any[]; walls: any[] }> } })._config.floors[0]!;
}

async function drag(ed: FloorplanCardEditor, selector: string): Promise<void> {
  const el = ed.shadowRoot!.querySelector(selector)!;
  const r = el.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const fire = (type: string, dx: number) =>
    el.dispatchEvent(
      new PointerEvent(type, {
        clientX: x + dx,
        clientY: y + dx,
        pointerId: 7,
        isPrimary: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        bubbles: true,
        composed: true,
        cancelable: true,
      })
    );
  fire("pointerdown", 0);
  fire("pointermove", 60);
  await frame();
  fire("pointerup", 60);
  await ed.updateComplete;
}

function toggle(ed: FloorplanCardEditor): HTMLButtonElement {
  return ed.shadowRoot!.querySelector<HTMLButtonElement>("button.lock-all")!;
}

describe("lock all (issue #471)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    localStorage.removeItem("easy-floorplan:lock-all");
  });

  it("pins devices and walls without writing `locked`, then lets go", async () => {
    const ed = await mount();
    toggle(ed).click();
    await ed.updateComplete;

    await drag(ed, ".edit-item");
    await drag(ed, "line.wall-hit");
    expect(floor(ed).items[0]).toMatchObject(START);
    expect(floor(ed).walls[0]).toMatchObject({ x1: 100, y1: 400 });
    // The wall is selected, but offers no handles to grab.
    expect(ed.shadowRoot!.querySelector("line.wall.selected")).toBeTruthy();
    expect(ed.shadowRoot!.querySelectorAll("circle.handle").length).toBe(0);
    expect(floor(ed).walls[0].locked).toBeUndefined();

    toggle(ed).click();
    await ed.updateComplete;
    await drag(ed, ".edit-item");
    expect(floor(ed).items[0].x).toBeGreaterThan(START.x);
  });

  it("is remembered by this browser", async () => {
    toggle(await mount()).click();
    expect(toggle(await mount()).getAttribute("aria-pressed")).toBe("true");
  });
});
