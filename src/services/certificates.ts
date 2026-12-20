import { getAccessToken } from './auth.js';
import { fetchCourse, updateCourse } from './courses.js';
import type { Updated } from './fullUpdate.js';

const PROGRESSES_URL = 'https://stepik.org/api/progresses';

interface Progress {
  id: string;
  cost: number;
}

interface ProgressesResponse {
  progresses: Progress[];
}

export interface CertificatePoints {
  regularThreshold: number | null;
  distinctionThreshold: number | null;
  maxPoints: number;
}

async function fetchMaxPoints(
  lastStep: string,
  accessToken: string,
): Promise<number> {
  const response = await fetch(`${PROGRESSES_URL}/${lastStep}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  const data: ProgressesResponse = await response.json();
  const progress = data.progresses[0];
  if (!progress) {
    throw new Error(`Progress ${lastStep} not found`);
  }
  return progress.cost;
}

export async function getCertificatePoints(
  courseId: number,
): Promise<CertificatePoints> {
  const accessToken = await getAccessToken();
  const course = await fetchCourse(courseId, accessToken);
  const maxPoints = await fetchMaxPoints(course.last_step, accessToken);

  return {
    regularThreshold: course.certificate_regular_threshold,
    distinctionThreshold: course.certificate_distinction_threshold,
    maxPoints,
  };
}

export interface UpdateCertificatePointsParams {
  regularThreshold?: number;
  distinctionThreshold?: number;
}

export async function updateCertificatePoints(
  courseId: number,
  params: UpdateCertificatePointsParams = {},
): Promise<Updated<CertificatePoints>> {
  const accessToken = await getAccessToken();
  const course = await fetchCourse(courseId, accessToken);
  const maxPoints = await fetchMaxPoints(course.last_step, accessToken);

  const distinctionThreshold = params.distinctionThreshold ?? maxPoints - 3;
  const regularThreshold = params.regularThreshold ?? maxPoints - 10;

  const { updateWarning } = await updateCourse(
    course,
    {
      certificate_regular_threshold: regularThreshold,
      certificate_distinction_threshold: distinctionThreshold,
    },
    accessToken,
  );

  return { regularThreshold, distinctionThreshold, maxPoints, updateWarning };
}
