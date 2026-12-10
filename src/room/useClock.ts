"use client";

import { useEffect, useState } from "react";
import { serverClock, type ClockState } from "./clock";

export function useClock() {
  const clock = serverClock();
  const [state, setState] = useState<ClockState>(clock.state);
  useEffect(() => clock.subscribe(setState), [clock]);
  return { clock, state };
}
