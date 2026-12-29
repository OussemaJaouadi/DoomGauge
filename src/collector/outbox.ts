// Holds the latest snapshot of each visit until the background acknowledges it.
// Each visit retries on its own: a rejected or stuck visit never blocks the others.

import { failure, isPermanent, type FailureCode, type Response, type SaveAck } from '../shared/messages';
import type { Visit } from '../shared/visit';

export const BACKOFF_MS = [1000, 2000, 4000, 8000, 16000, 30000] as const;
export const MAX_ATTEMPTS = 8;

interface Pending {
  visit: Visit;
  attempts: number;
  notBefore: number;
}

export type SendSnapshot = (visit: Visit, droppedSinceAck: number) => Promise<Response>;

export class Outbox {
  private readonly pending = new Map<string, Pending>();
  private running = false;
  private droppedSinceAck = 0;
  private droppedTotal = 0;

  constructor(
    private readonly send: SendSnapshot,
    private readonly onAck: (ack: SaveAck) => void,
    private readonly now: () => number = () => Date.now(),
  ) {}

  /** Replaces any older snapshot of the same visit; retry count and backoff stay with the visit. */
  put(visit: Visit): void {
    const existing = this.pending.get(visit.id);
    this.pending.set(visit.id, {
      visit,
      attempts: existing?.attempts ?? 0,
      notBefore: existing?.notBefore ?? this.now(),
    });
  }

  get size(): number {
    return this.pending.size;
  }

  get busy(): boolean {
    return this.running;
  }

  /** Snapshots given up on since this outbox was created. */
  get dropped(): number {
    return this.droppedTotal;
  }

  hasReady(): boolean {
    return this.ready().length > 0;
  }

  private ready(): Pending[] {
    const now = this.now();
    return [...this.pending.values()]
      .filter((entry) => entry.notBefore <= now)
      .sort((a, b) => a.visit.startedAt - b.visit.startedAt);
  }

  /** Delivers every ready snapshot, then any that became ready meanwhile. Never stops at a failure. */
  async flush(): Promise<void> {
    if (this.running) {
      return;
    }
    this.running = true;
    try {
      for (;;) {
        const ready = this.ready();
        if (ready.length === 0) {
          return;
        }
        for (const entry of ready) {
          await this.deliver(entry);
        }
      }
    } finally {
      this.running = false;
    }
  }

  /** Best-effort parallel send during unload while a flush is already running, preserving drop counts and ACK handling. */
  async sendUrgent(visit: Visit): Promise<void> {
    const reported = this.droppedSinceAck;
    let response: Response;
    try {
      response = await this.send(visit, reported);
    } catch {
      return;
    }
    if (!response.ok) {
      return;
    }
    this.droppedSinceAck = Math.max(0, this.droppedSinceAck - reported);
    const latest = this.pending.get(visit.id);
    if (latest && latest.visit.revision === visit.revision) {
      this.pending.delete(visit.id);
    }
    if ('revision' in response) {
      this.onAck(response);
    }
  }

  private async deliver(entry: Pending): Promise<void> {
    const sent = entry.visit;
    let response: Response;
    try {
      response = await this.send(sent, this.droppedSinceAck);
    } catch (cause) {
      response = failure('background-unavailable', String(cause));
    }
    const latest = this.pending.get(sent.id);
    if (!latest) {
      return;
    }
    if (response.ok) {
      this.droppedSinceAck = 0;
      if (latest.visit.revision === sent.revision) {
        this.pending.delete(sent.id);
      } else {
        latest.attempts = 0;
        latest.notBefore = this.now();
      }
      if ('revision' in response) {
        this.onAck(response);
      }
      return;
    }
    if (isPermanent(response.code)) {
      this.drop(latest, response.code);
      return;
    }
    latest.attempts += 1;
    if (latest.attempts >= MAX_ATTEMPTS) {
      this.drop(latest, response.code);
      return;
    }
    const backoff = BACKOFF_MS[Math.min(latest.attempts - 1, BACKOFF_MS.length - 1)]!;
    latest.notBefore = this.now() + backoff;
  }

  private drop(entry: Pending, code: FailureCode): void {
    this.pending.delete(entry.visit.id);
    this.droppedSinceAck += 1;
    this.droppedTotal += 1;
    console.error(`[DoomGauge] dropped visit ${entry.visit.id} after ${entry.attempts} attempts: ${code}`);
  }
}
