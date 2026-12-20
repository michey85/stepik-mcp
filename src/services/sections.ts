import { getAccessToken } from './auth.js';
import { putFullObject, type Updated } from './fullUpdate.js';
import { fetchAllByIds } from './stepikApi.js';

const SECTIONS_URL = 'https://stepik.org/api/sections';

export interface Section {
  id: number;
  course: number;
  title: string;
  position: number;
  units: number[];
  description: string;
  required_percent: number;
  is_exam: boolean;
  exam_duration_minutes: number;
  random_exam_problems_count: number;
}

interface SectionsResponse {
  sections: Section[];
}

export async function getSections(sectionIds: number[]): Promise<Section[]> {
  return fetchAllByIds<'sections', Section>(
    SECTIONS_URL,
    'sections',
    sectionIds,
  );
}

export interface CreateSectionParams {
  courseId: number;
  title: string;
  position: number;
  description?: string;
}

export interface UpdateSectionParams {
  sectionId: number;
  title?: string;
  position?: number;
  description?: string;
}

async function fetchSection(sectionId: number): Promise<Section> {
  const accessToken = await getAccessToken();

  const response = await fetch(`${SECTIONS_URL}/${sectionId}`, {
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

  const data: SectionsResponse = await response.json();
  const section = data.sections[0];
  if (!section) {
    throw new Error(`Section ${sectionId} not found`);
  }
  return section;
}

export async function createSection(
  params: CreateSectionParams,
): Promise<Section> {
  const accessToken = await getAccessToken();

  const response = await fetch(SECTIONS_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      section: {
        course: params.courseId,
        title: params.title,
        position: params.position,
        description: params.description ?? '',
        required_percent: 100,
        exam_duration_minutes: 60,
        random_exam_problems_count: 20,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(
      `HTTP error! status: ${response.status} ${await response.text()}`,
    );
  }

  const data: SectionsResponse = await response.json();
  return data.sections[0];
}

/** WriteSectionSerializer in the API docs */
const SECTION_WRITABLE_FIELDS = [
  'course',
  'title',
  'position',
  'description',
  'discounting_policy',
  'required_section',
  'required_percent',
  'is_exam',
  'is_exam_without_progress',
  'exam_duration_minutes',
  'random_exam_problems_course',
  'random_exam_problems_count',
  'begin_date_source',
  'end_date_source',
  'soft_deadline_source',
  'hard_deadline_source',
  'grading_policy_source',
] as const;

export async function updateSection(
  params: UpdateSectionParams,
): Promise<Updated<Section>> {
  const current = await fetchSection(params.sectionId);

  return putFullObject<Section>({
    url: `${SECTIONS_URL}/${params.sectionId}`,
    accessToken: await getAccessToken(),
    requestKey: 'section',
    responseKey: 'sections',
    current,
    writableFields: SECTION_WRITABLE_FIELDS,
    changes: {
      title: params.title,
      position: params.position,
      description: params.description,
    },
  });
}
