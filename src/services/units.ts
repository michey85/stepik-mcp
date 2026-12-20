import { getAccessToken } from './auth.js';
import { putFullObject, type Updated } from './fullUpdate.js';
import { fetchAllByIds } from './stepikApi.js';

const UNITS_URL = 'https://stepik.org/api/units';

export interface Unit {
  id: number;
  section: number;
  lesson: number;
  position: number;
}

interface UnitsResponse {
  units: Unit[];
}

export interface CreateUnitParams {
  sectionId: number;
  lessonId: number;
  position: number;
}

export interface UpdateUnitParams {
  unitId: number;
  sectionId?: number;
  lessonId?: number;
  position?: number;
}

export async function getUnits(unitIds: number[]): Promise<Unit[]> {
  return fetchAllByIds<'units', Unit>(UNITS_URL, 'units', unitIds);
}

async function fetchUnit(unitId: number): Promise<Unit> {
  const accessToken = await getAccessToken();

  const response = await fetch(`${UNITS_URL}/${unitId}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(
      `HTTP error! status: ${response.status} ${await response.text()}`,
    );
  }

  const data: UnitsResponse = await response.json();
  const unit = data.units[0];
  if (!unit) {
    throw new Error(`Unit ${unitId} not found`);
  }
  return unit;
}

export async function createUnit(params: CreateUnitParams): Promise<Unit> {
  const accessToken = await getAccessToken();

  const response = await fetch(UNITS_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      unit: {
        section: params.sectionId,
        lesson: params.lessonId,
        position: params.position,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(
      `HTTP error! status: ${response.status} ${await response.text()}`,
    );
  }

  const data: UnitsResponse = await response.json();
  return data.units[0];
}

/** WriteUnitSerializer in the API docs */
const UNIT_WRITABLE_FIELDS = [
  'section',
  'lesson',
  'position',
  'begin_date_source',
  'end_date_source',
  'soft_deadline_source',
  'hard_deadline_source',
  'grading_policy_source',
] as const;

export async function updateUnit(
  params: UpdateUnitParams,
): Promise<Updated<Unit>> {
  const current = await fetchUnit(params.unitId);
  const isMoved =
    params.sectionId !== undefined && params.sectionId !== current.section;

  return putFullObject<Unit>({
    url: `${UNITS_URL}/${params.unitId}`,
    accessToken: await getAccessToken(),
    requestKey: 'unit',
    responseKey: 'units',
    current,
    writableFields: UNIT_WRITABLE_FIELDS,
    changes: {
      section: params.sectionId,
      lesson: params.lessonId,
      position: params.position,
    },
    // The old position may not exist in the new section
    recalculatedFields: isMoved ? ['position'] : [],
  });
}
