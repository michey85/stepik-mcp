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
}

export async function putFullObject<T extends object>({
  url,
  accessToken,
  requestKey,
  responseKey,
  current,
  writableFields,
  changes,
}: FullUpdateParams): Promise<T> {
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

  assertNothingLost(
    before,
    updated as Record<string, unknown>,
    writableFields.filter((field) => changes[field] === undefined),
  );
  return updated;
}

/** Throws with the previous values if any of `fields` differ after an update */
export function assertNothingLost(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  fields: string[],
): void {
  const lost = fields.filter(
    (field) =>
      field in before && comparable(before[field]) !== comparable(after[field]),
  );
  if (lost.length === 0) return;

  const details = lost
    .map((field) =>
      field.startsWith('lti_')
        ? `${field} (value hidden)`
        : `${field}: ${comparable(before[field])} → ${comparable(after[field])}`,
    )
    .join('\n');
  throw new Error(
    `The update was saved, but Stepik also changed fields that should have stayed the same. Previous → current values:\n${details}`,
  );
}

function comparable(value: unknown): string {
  // Embedded objects (e.g. intro_video) carry volatile data; the id identifies them
  if (value && typeof value === 'object' && 'id' in value) {
    return `id ${value.id}`;
  }
  // Stepik normalizes line breaks on save
  return JSON.stringify(value ?? null).replaceAll('\\r\\n', '\\n');
}
