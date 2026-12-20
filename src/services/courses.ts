import { getAccessToken } from './auth.js';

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
}

interface CoursesResponse {
  courses: Course[];
}

export async function getCourse(courseId: number): Promise<Course> {
  return fetchCourse(courseId, await getAccessToken());
}

async function fetchCourse(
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

export interface UpdateCourseDescriptionParams {
  description?: string;
  summary?: string;
  requirements?: string;
  workload?: string;
}

export async function updateCourseDescription(
  courseId: number,
  params: UpdateCourseDescriptionParams,
): Promise<Course> {
  const course = await getCourse(courseId);
  const accessToken = await getAccessToken();

  const response = await fetch(`${COURSES_URL}/${courseId}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      course: {
        title: course.title,
        language: course.language,
        description: params.description ?? course.description,
        summary: params.summary ?? course.summary,
        requirements: params.requirements ?? course.requirements,
        workload: params.workload ?? course.workload,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(
      `HTTP error! status: ${response.status} ${await response.text()}`,
    );
  }

  const data: CoursesResponse = await response.json();
  const updated = data.courses[0];
  if (!updated) {
    throw new Error(`Course ${courseId} not found`);
  }
  return updated;
}

export interface CoursePriceUpdate {
  course: Course;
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

  const response = await fetch(`${COURSES_URL}/${courseId}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      course: {
        title: course.title,
        language: course.language,
        // Resent unchanged so that the PUT cannot reset them
        description: course.description,
        summary: course.summary,
        requirements: course.requirements,
        workload: course.workload,
        currency_code: course.currency_code,
        is_paid: true,
        price: price.toFixed(2),
      },
    }),
  });

  if (!response.ok) {
    throw new Error(
      `HTTP error! status: ${response.status} ${await response.text()}`,
    );
  }

  const data: CoursesResponse = await response.json();
  const updated = data.courses[0];
  if (!updated) {
    throw new Error(`Course ${courseId} not found`);
  }
  if (Number(updated.price) !== Number(price.toFixed(2))) {
    throw new Error(
      `Stepik did not apply the new price: course ${courseId} still costs ${updated.price}`,
    );
  }
  return { course: updated, previousPrice: course.price };
}
