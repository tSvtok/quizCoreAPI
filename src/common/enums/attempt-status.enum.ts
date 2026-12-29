/** Status of a learner attempt. */
export enum AttemptStatus {
  /** At least one EXPLAIN answer waits for manual grading. */
  EN_ATTENTE_CORRECTION = 'EN_ATTENTE_CORRECTION',
  /** Every answer is graded; total and percentage are final. */
  CORRIGEE = 'CORRIGEE',
}
