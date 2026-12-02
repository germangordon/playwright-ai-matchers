import type { Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { summarizeUsage, USAGE_ANNOTATION, type UsageRecord } from './usage';

export interface AIUsageReporterOptions {
  /** Where to print the summary (defaults to stdout). */
  write?: (line: string) => void;
}

/**
 * Playwright reporter that prints the tokens and estimated cost of the AI matchers at the end of
 * the run. Add it next to your usual reporter:
 *
 *   reporter: [['list'], ['playwright-ai-matchers/reporter']]
 */
export default class AIUsageReporter implements Reporter {
  private readonly records: UsageRecord[] = [];
  private readonly write: (line: string) => void;

  constructor(options: AIUsageReporterOptions = {}) {
    this.write = options.write ?? ((line) => process.stdout.write(`${line}\n`));
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const annotations = (result as { annotations?: TestResult['annotations'] }).annotations ?? test.annotations;
    for (const annotation of annotations) {
      if (annotation.type !== USAGE_ANNOTATION || !annotation.description) continue;
      try {
        this.records.push(JSON.parse(annotation.description) as UsageRecord);
      } catch {
        // Ignore malformed annotations: the summary is best-effort.
      }
    }
  }

  onEnd(): void {
    this.write(summarizeUsage(this.records));
  }

  printsToStdio(): boolean {
    return false;
  }
}
