<script setup lang="ts">
import type {
  ParticipantRegistrationDraft,
  ResolvedParticipantRegistrationDefinition
} from '~/domains/applications/participant-registration-definition'

import RegistrationConfirmations from '~/components/account/molecules/RegistrationConfirmations.vue'
import { participantRegistrationSectionDomId } from '~/domains/applications/participant-registration-definition'

const props = defineProps<{
  draft: ParticipantRegistrationDraft
  definition: ResolvedParticipantRegistrationDefinition
  eventLocationLabel: string
  inPersonCommitmentDateLabel: string
  errors: Record<string, string>
  disabled?: boolean
}>()
const emit = defineEmits<{
  update: [field: 'inPersonAttendanceCommitment' | 'termsAccepted', checked: boolean]
}>()

const confirmations = computed(() => {
  const { inPerson, terms } = props.definition.commitments
  const items = []
  if (inPerson) {
    items.push({
      field: 'inPersonAttendanceCommitment' as const,
      inputId: participantRegistrationSectionDomId('attendance'),
      label: `If approved, I’ll attend in person on ${props.inPersonCommitmentDateLabel} in ${props.eventLocationLabel}.`,
      checked: props.draft.inPersonAttendanceCommitment,
      error: props.errors.inPersonAttendanceCommitment
    })
  }
  if (terms) {
    items.push({
      field: 'termsAccepted' as const,
      inputId: participantRegistrationSectionDomId('terms'),
      label: 'I agree to the Application Terms.',
      checked: props.draft.termsAccepted,
      error: props.errors.termsAccepted,
      documentName: 'Application Terms',
      document: terms
    })
  }
  return items
})
</script>

<template>
  <RegistrationConfirmations
    :items="confirmations"
    :disabled="disabled"
    @update="(field, checked) => emit('update', field, checked)"
  />
</template>
