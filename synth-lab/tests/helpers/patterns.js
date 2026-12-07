// Small read helpers over a StepPattern (or its read-only view) that only the tests need.

const steps = (pattern) => Array.from({ length: pattern.length }, (_, i) => pattern.step(i));

export const isEmpty = (pattern) => steps(pattern).every((step) => !step.on);
export const activeCount = (pattern) => steps(pattern).filter((step) => step.on).length;
export const usedNotes = (pattern) => [...new Set(steps(pattern).filter((step) => step.on).map((step) => step.note))];
