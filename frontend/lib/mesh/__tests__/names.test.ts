// Name changes in the mesh (docs/14): one person shows under one name, and renames are announced.

import { describe, expect, it } from "vitest";
import { SimNetwork } from "./sim";

async function pair() {
  let clock = 1_700_000_000_000;
  const now = () => clock;
  const tick = (ms = 1000) => (clock += ms);
  const net = new SimNetwork({ now });
  const [a, b] = await net.addNodes(2);
  net.connect(a, b);
  net.run();
  return { net, a, b, tick };
}

describe("mesh names", () => {
  it("shows old messages under the sender's new name and adds one 'is now' line", async () => {
    const { net, a, b, tick } = await pair();
    a.service.sendText("hi");
    net.run();
    tick();

    a.service.setNickname("Sam");
    net.run();
    tick();
    a.service.sendText("hello again");
    net.run();

    const msgs = b.service.getSnapshot().messages;
    expect(msgs.map((m) => (m.system ? `[${m.text}]` : `${m.nickname}: ${m.text}`))).toEqual([
      "Sam: hi",
      "[n0 is now Sam]",
      "Sam: hello again",
    ]);
    expect(b.service.getSnapshot().peers.find((p) => p.fingerprint === a.identity.fingerprint)?.nickname).toBe("Sam");
  });

  it("shows my own rename in chats where I wrote, and my old messages under my new name", async () => {
    const { net, a, tick } = await pair();
    a.service.sendText("hi");
    net.run();
    tick();
    a.service.setNickname("Sam");

    const msgs = a.service.getSnapshot().messages;
    expect(msgs.map((m) => (m.system ? `[${m.text}]` : `${m.nickname}: ${m.text}`))).toEqual([
      "Sam: hi",
      "[n0 is now Sam]",
    ]);
  });

  it("adds no line in chats where the person never wrote", async () => {
    const { net, a, b, tick } = await pair();
    b.service.sendText("only b talks here");
    net.run();
    tick();
    a.service.setNickname("Sam");
    net.run();
    expect(b.service.getSnapshot().messages.some((m) => m.system)).toBe(false);
  });

  it("an older packet caught up later can't bring back an old name", async () => {
    const { net, a, b, tick } = await pair();
    a.service.sendText("hi");
    net.run();
    tick();
    a.service.setNickname("Sam");
    net.run();

    const svc = b.service as unknown as { noteName(fp: string, name: string, at: number): void };
    svc.noteName(a.identity.fingerprint, "n0", 1); // an old message arriving late
    const snap = b.service.getSnapshot();
    expect(snap.messages.filter((m) => !m.system).every((m) => m.nickname === "Sam")).toBe(true);
    expect(snap.messages.filter((m) => m.system)).toHaveLength(1);
  });

  it("doesn't count 'is now' lines as unread", async () => {
    const { net, a, b, tick } = await pair();
    a.service.sendText("hi");
    net.run();
    b.service.setActiveChannel(""); // the Lobby is open on b, so "hi" is read
    tick();
    a.service.setNickname("Sam");
    net.run();
    expect(b.service.getSnapshot().messages.some((m) => m.system)).toBe(true);
    expect(b.service.getSnapshot().lobbyUnread).toBe(0);
  });
});
