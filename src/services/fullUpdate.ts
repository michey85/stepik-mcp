export interface UpdateWarning {
  /** Set when the update was saved, but fields that were only resent differ */
  updateWarning?: string;
}

export type Updated<T> = T & UpdateWarning;

/**
 * Stepik's PUT replaces the whole object: writable fields missing from the
 * request are reset to their defaults. So every update has to send all writable
 * fields back, with the current values for whatever is not being changed.
 */
export interface FullUpdateParams {
  url: string;
  accessToken: string;
  /** Key of the object in the request body, e.g. `course` */
  requestKey: string;
  /** Key of the list in the response, e.g. `courses` */
  responseKey: string;
  /** The object exactly as returned by GET */
  current: object;
  writableFields: readonly string[];
  /** Fields to change, by API name; undefined means "keep the current value" */
  changes: Record<string, unknown>;
  /** Unchanged fields that Stepik may legitimately recalculate on this update */
  recalculatedFields?: readonly string[];
}

export async function putFullObject<T extends object>({
  url,
  accessToken,
  requestKey,
  responseKey,
  current,
  writableFields,
  changes,
  recalculatedFields = [],
}: FullUpdateParams): Promise<Updated<T>> {
  const before = current as Record<string, unknown>;
  const body: Record<string, unknown> = {};
  for (const field of writableFields) {
    const value = changes[field] ?? before[field];
    if (value !== undefined) body[field] = value;
  }

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ [requestKey]: body }),
  });

  if (!response.ok) {
    throw new Error(
      `HTTP error! status: ${response.status} ${await response.text()}`,
    );
  }

  const data: Record<string, T[]> = await response.json();
  const updated = data[responseKey]?.[0];
  if (!updated) {
    throw new Error(`Stepik returned no ${requestKey} after the update`);
  }

  const updateWarning = describeUnexpectedChanges(
    before,
    updated as Record<string, unknown>,
    writableFields.filter(
      (field) =>
        changes[field] === undefined && !recalculatedFields.includes(field),
    ),
  );
  return { ...updated, updateWarning };
}

/**
 * Describes which of `fields` differ after an update, with their previous values.
 * Not an error: the update is already saved, and Stepik may just have
 * reformatted a value, so throwing would invite a retry of a successful change.
 */
export function describeUnexpectedChanges(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  fields: string[],
): string | undefined {
  const changed = fields.filter(
    (field) =>
      field in before && comparable(before[field]) !== comparable(after[field]),
  );
  if (changed.length === 0) return undefined;

  const details = changed
    .map((field) =>
      field.startsWith('lti_')
        ? `${field} (value hidden)`
        : `${field}: ${comparable(before[field])} → ${comparable(after[field])}`,
    )
    .join('\n');
  return `The update was saved, but Stepik also changed fields that should have stayed the same. Previous → current values:\n${details}`;
}

/** Text to append to a tool's success message; empty if there is no warning */
export function warningNote({ updateWarning }: UpdateWarning): string {
  return updateWarning ? `\n\nWarning: ${updateWarning}` : '';
}

function comparable(value: unknown): string {
  // Embedded objects (e.g. intro_video) carry volatile data; the id identifies them
  if (value && typeof value === 'object' && 'id' in value) {
    return `id ${value.id}`;
  }
  // Stepik normalizes line breaks on save
  return JSON.stringify(value ?? null).replaceAll('\\r\\n', '\\n');
}
