/** Lifecycle status of a quiz. */
export enum QuizStatus {
  /** Draft: questions can be added, edited and removed. Invisible to learners. */
  BROUILLON = 'BROUILLON',
  /** Published: content is frozen and learners can submit attempts. */
  PUBLIE = 'PUBLIE',
  /** Closed: no new submission accepted. */
  CLOTURE = 'CLOTURE',
}
