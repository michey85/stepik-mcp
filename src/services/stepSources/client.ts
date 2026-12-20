import {
  describeUnexpectedChanges,
  type UpdateWarning,
} from '../fullUpdate.js';

const STEP_SOURCES_URL = 'https://stepik.org/api/step-sources';

export interface StepSource extends UpdateWarning {
  id: number;
  lesson: number;
  position: number;
  block: {
    name: string;
    text: string;
  };
}

export interface RawStepSource {
  id: number;
  lesson: number;
  position: number;
  cost: number;
  is_solutions_unlocked: boolean;
  solutions_unlocked_attempts: number;
  has_submissions_restrictions: boolean;
  max_submissions_count: number;
  block: {
    name: string;
    text: string;
    video: unknown;
    subtitles: unknown;
    source: Record<string, any>;
    feedback_correct?: string;
    feedback_wrong?: string;
  };
}

interface StepSourcesResponse<T> {
  'step-sources': T[];
}

async function request<T>(
  url: string,
  accessToken: string,
  init: { method?: 'POST' | 'PUT'; body?: unknown } = {},
): Promise<T | undefined> {
  const response = await fetch(url, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
      ...(init.body !== undefined && { 'Content-Type': 'application/json' }),
    },
    body:
      init.body !== undefined
        ? JSON.stringify({ stepSource: init.body })
        : undefined,
  });

  if (!response.ok) {
    throw new Error(
      `HTTP error! status: ${response.status} ${await response.text()}`,
    );
  }

  const data: StepSourcesResponse<T> = await response.json();
  return data['step-sources'][0];
}

export async function fetchStepSource(
  accessToken: string,
  stepId: number,
): Promise<RawStepSource> {
  const stepSource = await request<RawStepSource>(
    `${STEP_SOURCES_URL}/${stepId}`,
    accessToken,
  );
  if (!stepSource) {
    throw new Error(`Step ${stepId} not found`);
  }
  return stepSource;
}

export function assertBlockName(
  stepSource: RawStepSource,
  expected: string,
  label: string,
): void {
  if (stepSource.block.name !== expected) {
    throw new Error(
      `Step ${stepSource.id} is a '${stepSource.block.name}' step, not ${label}`,
    );
  }
}

export async function createStepSource(
  accessToken: string,
  stepSource: Record<string, unknown>,
): Promise<StepSource> {
  return (await request<StepSource>(STEP_SOURCES_URL, accessToken, {
    method: 'POST',
    body: stepSource,
  }))!;
}

/** WriteStepSourceSerializer in the API docs (without `block`), plus `lesson` */
const STEP_WRITABLE_FIELDS = [
  'lesson',
  'position',
  'cost',
  'is_solutions_unlocked',
  'solutions_unlocked_attempts',
  'has_submissions_restrictions',
  'max_submissions_count',
] as const;

/** WriteBlockEditSerializer in the API docs */
const BLOCK_WRITABLE_FIELDS = [
  'name',
  'text',
  'video',
  'source',
  'subtitles',
  'feedback_correct',
  'feedback_wrong',
] as const;

export interface StepSourceChanges {
  position?: number;
  cost?: number;
  block: {
    /** Expected step type: a PUT with another name would convert the step */
    name: string;
    text?: string;
    /** Replaces the whole source, so it must include the fields to keep */
    source?: Record<string, unknown>;
    feedback_correct?: string;
    feedback_wrong?: string;
  };
}

function withChanges(
  current: object,
  fields: readonly string[],
  changes: object,
): Record<string, unknown> {
  const before = current as Record<string, unknown>;
  const changed = changes as Record<string, unknown>;
  return Object.fromEntries(
    fields.map((field) => [field, changed[field] ?? before[field]]),
  );
}

/** Keeps everything that is not in `changes`: PUT resets omitted fields */
export async function updateStepSource(
  accessToken: string,
  current: RawStepSource,
  { block, ...changes }: StepSourceChanges,
): Promise<StepSource> {
  assertBlockName(current, block.name, `a '${block.name}' step`);

  const updated = await request<RawStepSource>(
    `${STEP_SOURCES_URL}/${current.id}`,
    accessToken,
    {
      method: 'PUT',
      body: {
        ...withChanges(current, STEP_WRITABLE_FIELDS, changes),
        block: withChanges(current.block, BLOCK_WRITABLE_FIELDS, block),
      },
    },
  );
  if (!updated) {
    throw new Error(`Stepik returned no step ${current.id} after the update`);
  }

  const unchanged = (fields: readonly string[], changed: object) =>
    fields.filter(
      (field) => (changed as Record<string, unknown>)[field] === undefined,
    );
  const updateWarning = describeUnexpectedChanges(
    { ...current.block, ...current },
    { ...updated.block, ...updated },
    [
      ...unchanged(STEP_WRITABLE_FIELDS, changes),
      ...unchanged(BLOCK_WRITABLE_FIELDS, block),
    ],
  );
  return { ...updated, updateWarning };
}
