export interface Clock {
  now(): Date;
}

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}

export class VirtualClock implements Clock {
  private currentMs: number;

  constructor(initial: Date | number = Date.now()) {
    this.currentMs = typeof initial === "number" ? initial : initial.getTime();
  }

  now(): Date {
    return new Date(this.currentMs);
  }

  set(next: Date | number): void {
    this.currentMs = typeof next === "number" ? next : next.getTime();
  }

  advanceMs(deltaMs: number): void {
    this.currentMs += deltaMs;
  }
}
