/** Status of an internal invitation to join a class. */
export enum InvitationStatus {
  /** Waiting for the learner answer. */
  EN_ATTENTE = 'EN_ATTENTE',
  /** Learner accepted; he is now a member of the class. */
  ACCEPTEE = 'ACCEPTEE',
  /** Learner refused; no membership. */
  REFUSEE = 'REFUSEE',
}
