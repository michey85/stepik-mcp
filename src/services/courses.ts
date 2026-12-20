import { getAccessToken } from './auth.js';
import { putFullObject, warningNote, type Updated } from './fullUpdate.js';

const COURSES_URL = 'https://stepik.org/api/courses';

export interface Course {
  id: number;
  title: string;
  language: string;
  sections: number[];
  description: string;
  summary: string;
  requirements: string;
  workload: string;
  is_paid: boolean;
  price: string | null;
  currency_code: string | null;
  last_step: string;
  certificate_regular_threshold: number | null;
  certificate_distinction_threshold: number | null;
}

interface CoursesResponse {
  courses: Course[];
}

export async function getCourse(courseId: number): Promise<Course> {
  return fetchCourse(courseId, await getAccessToken());
}

export async function fetchCourse(
  courseId: number,
  accessToken: string,
): Promise<Course> {
  const response = await fetch(`${COURSES_URL}/${courseId}`, {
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

  const data: CoursesResponse = await response.json();
  const course = data.courses[0];
  if (!course) {
    throw new Error(`Course ${courseId} not found`);
  }
  return course;
}

/** WriteCourseSerializer in the API docs, minus the write-only `captcha` */
const COURSE_WRITABLE_FIELDS = [
  'title',
  'title_en',
  'language',
  'summary',
  'description',
  'requirements',
  'workload',
  'target_audience',
  'course_format',
  'learning_format',
  'acquired_skills',
  'acquired_assets',
  'content_details',
  'intro',
  'intro_video',
  'preview_lesson',
  'difficulty',
  'course_type',
  'tags',
  'owner',
  'authors',
  'instructors',
  'certificate',
  'certificate_regular_threshold',
  'certificate_distinction_threshold',
  'is_certificate_auto_issued',
  'is_certificate_with_score',
  'is_paid',
  'price',
  'currency_code',
  'is_public',
  'is_enabled',
  'is_adaptive',
  'is_idea_compatible',
  'variant_title',
  'variant_description',
  'is_variant_active',
  'learners_limit',
  'enrollment_begin_date',
  'enrollment_end_date',
  'begin_date_source',
  'end_date_source',
  'soft_deadline_source',
  'hard_deadline_source',
  'grading_policy_source',
  'lti_consumer_key',
  'lti_secret_key',
  'lti_private_profile',
] as const;

type CourseChanges = Partial<
  Record<(typeof COURSE_WRITABLE_FIELDS)[number], unknown>
>;

/** The only way to PUT a course: keeps every field that is not in `changes` */
export async function updateCourse(
  current: Course,
  changes: CourseChanges,
  accessToken: string,
): Promise<Updated<Course>> {
  return putFullObject<Course>({
    url: `${COURSES_URL}/${current.id}`,
    accessToken,
    requestKey: 'course',
    responseKey: 'courses',
    current,
    writableFields: COURSE_WRITABLE_FIELDS,
    changes,
  });
}

export interface UpdateCourseDescriptionParams {
  description?: string;
  summary?: string;
  requirements?: string;
  workload?: string;
}

export async function updateCourseDescription(
  courseId: number,
  params: UpdateCourseDescriptionParams,
): Promise<Updated<Course>> {
  const accessToken = await getAccessToken();
  const course = await fetchCourse(courseId, accessToken);
  return updateCourse(course, { ...params }, accessToken);
}

export interface CoursePriceUpdate {
  course: Updated<Course>;
  previousPrice: string | null;
}

export async function updateCoursePrice(
  courseId: number,
  price: number,
): Promise<CoursePriceUpdate> {
  const accessToken = await getAccessToken();
  const course = await fetchCourse(courseId, accessToken);

  // Setting a price on a free course would silently turn it into a paid one
  if (!course.is_paid) {
    throw new Error(
      `Course ${courseId} ("${course.title}") is free; make it paid on Stepik before changing its price`,
    );
  }

  const newPrice = price.toFixed(2);
  const updated = await updateCourse(course, { price: newPrice }, accessToken);
  if (Number(updated.price) !== Number(newPrice)) {
    throw new Error(
      `Stepik did not apply the new price: course ${courseId} still costs ${updated.price}${warningNote(updated)}`,
    );
  }
  return { course: updated, previousPrice: course.price };
}
