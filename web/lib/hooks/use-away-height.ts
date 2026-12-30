import { type RefObject, useEffect, useState } from "react";

// Far enough that a fast wheel scroll doesn't outrun the cards.
const MARGIN = "1200px 0px";
const observers = new WeakMap<Element | Document, IntersectionObserver>();
const onCross = new WeakMap<Element, (isAway: boolean) => void>();

function watch(element: HTMLElement, callback: (isAway: boolean) => void) {
  const root = element.closest("[data-slot=page-scroll]");
  let observer = observers.get(root ?? document);
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          onCross.get(entry.target)?.(!entry.isIntersecting);
      },
      { root, rootMargin: MARGIN },
    );
    observers.set(root ?? document, observer);
  }
  onCross.set(element, callback);
  observer.observe(element);
  return () => {
    observer.unobserve(element);
    onCross.delete(element);
  };
}

/** "unknown" until the element has first been placed, then "near" or its height. */
type Away = number | "near" | "unknown";

/**
 * The height an element had when it went far off screen, or "near". The caller drops the contents and keeps the height, so a long list
 * holds only what is close to the screen.
 *
 * `measuredFor` lists what the height depends on: when any of it changes, the
 * contents come back once to be measured again.
 */
export function useAwayHeight(
  ref: RefObject<HTMLElement | null>,
  measuredFor: readonly unknown[],
): Away {
  const [away, setAway] = useState<Away>("unknown");
  const [measured, setMeasured] = useState(measuredFor);
  if (measured.some((value, index) => value !== measuredFor[index])) {
    setMeasured(measuredFor);
    setAway("unknown");
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new measurement needs a new first report from the observer
  useEffect(() => {
    let stop: (() => void) | undefined;
    let isDone = false;
    // A late font would change the height after it was taken.
    document.fonts.ready.then(() => {
      const element = ref.current;
      if (isDone || !element) return;
      stop = watch(element, (isAway) =>
        setAway((was) => {
          if (!isAway) return "near";
          return typeof was === "number" ? was : element.offsetHeight;
        }),
      );
    });
    return () => {
      isDone = true;
      stop?.();
    };
  }, [ref, measured]);

  return away;
}
